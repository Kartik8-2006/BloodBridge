import { NextRequest, NextResponse } from 'next/server';
import { ApiError } from './lib/errors';
import { logger } from './lib/logger';
import { loadUser } from './auth';
import type { Deps } from './deps';
import type { User } from '../generated/prisma/client';

export interface RouteCtx {
  req: NextRequest;
  params: Record<string, string>;
  query: URLSearchParams;
  deps: Deps;
  user: User | null;
  requireUser(): Promise<User>;
  json<T = Record<string, unknown>>(): Promise<T>;
  rawBody(): Promise<Buffer>;
  formData(): Promise<FormData>;
}

export type RouteHandler = (ctx: RouteCtx) => Promise<Response | unknown>;

interface RegisteredRoute {
  method: string;
  pattern: string[];
  authed: boolean;
  handler: RouteHandler;
}

export class ApiRouter {
  private routes: RegisteredRoute[] = [];

  private add(method: string, path: string, authed: boolean, handler: RouteHandler) {
    const clean = path.replace(/^\/+|\/+$/g, '');
    const pattern = clean ? clean.split('/') : [];
    this.routes.push({ method, pattern, authed, handler });
  }

  get(path: string, handler: RouteHandler, opts?: { authed?: boolean }) {
    this.add('GET', path, opts?.authed ?? false, handler);
  }
  post(path: string, handler: RouteHandler, opts?: { authed?: boolean }) {
    this.add('POST', path, opts?.authed ?? false, handler);
  }
  put(path: string, handler: RouteHandler, opts?: { authed?: boolean }) {
    this.add('PUT', path, opts?.authed ?? false, handler);
  }
  patch(path: string, handler: RouteHandler, opts?: { authed?: boolean }) {
    this.add('PATCH', path, opts?.authed ?? false, handler);
  }
  delete(path: string, handler: RouteHandler, opts?: { authed?: boolean }) {
    this.add('DELETE', path, opts?.authed ?? false, handler);
  }

  mount(prefix: string, sub: ApiRouter, opts?: { authed?: boolean }) {
    const cleanPrefix = prefix.replace(/^\/+|\/+$/g, '');
    const prefixParts = cleanPrefix ? cleanPrefix.split('/') : [];
    for (const r of sub.routes) {
      this.routes.push({
        method: r.method,
        pattern: [...prefixParts, ...r.pattern],
        authed: (opts?.authed ?? false) || r.authed,
        handler: r.handler,
      });
    }
  }

  async handle(req: NextRequest, pathSegments: string[], deps: Deps): Promise<Response> {
    const method = req.method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== method) continue;
      if (route.pattern.length !== pathSegments.length) continue;

      const params: Record<string, string> = {};
      let matched = true;
      for (let i = 0; i < route.pattern.length; i++) {
        const pat = route.pattern[i]!;
        const seg = pathSegments[i]!;
        if (pat.startsWith(':')) {
          params[pat.slice(1)] = decodeURIComponent(seg);
        } else if (pat !== seg) {
          matched = false;
          break;
        }
      }
      if (!matched) continue;

      try {
        let cachedUser: User | null = null;
        const requireUser = async () => {
          if (cachedUser) return cachedUser;
          cachedUser = await loadUser(deps.db, deps.auth, deps.env);
          return cachedUser;
        };

        if (route.authed) {
          await requireUser();
        }

        const ctx: RouteCtx = {
          req,
          params,
          query: req.nextUrl.searchParams,
          deps,
          user: cachedUser,
          requireUser,
          async json<T = Record<string, unknown>>() {
            try {
              const text = await req.text();
              if (!text) return {} as T;
              return JSON.parse(text) as T;
            } catch {
              throw new ApiError(400, 'bad_json', 'The request body is not valid JSON.');
            }
          },
          async rawBody() {
            const ab = await req.arrayBuffer();
            return Buffer.from(ab);
          },
          async formData() {
            return req.formData();
          },
        };

        const result = await route.handler(ctx);
        if (result instanceof Response) return result;
        if (result === undefined) return new NextResponse(null, { status: 204 });
        return NextResponse.json(result);
      } catch (err) {
        if (err instanceof ApiError) {
          return NextResponse.json(
            { error: { code: err.code, message: err.message, details: err.details } },
            { status: err.status },
          );
        }
        logger.error({ err, path: '/' + pathSegments.join('/') }, 'Unhandled API error');
        return NextResponse.json(
          { error: { code: 'internal_error', message: 'Something went wrong on our side. Please try again.' } },
          { status: 500 },
        );
      }
    }

    return NextResponse.json(
      { error: { code: 'not_found', message: 'That endpoint does not exist.' } },
      { status: 404 },
    );
  }
}

