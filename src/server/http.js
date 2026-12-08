import { NextResponse } from 'next/server';
import { ApiError } from './lib/errors.js';
import { logger } from './lib/logger.js';
import { loadUser } from './auth.js';
export class ApiRouter {
    routes = [];
    add(method, path, authed, handler) {
        const clean = path.replace(/^\/+|\/+$/g, '');
        const pattern = clean ? clean.split('/') : [];
        this.routes.push({ method, pattern, authed, handler });
    }
    get(path, handler, opts) {
        this.add('GET', path, opts?.authed ?? false, handler);
    }
    post(path, handler, opts) {
        this.add('POST', path, opts?.authed ?? false, handler);
    }
    put(path, handler, opts) {
        this.add('PUT', path, opts?.authed ?? false, handler);
    }
    patch(path, handler, opts) {
        this.add('PATCH', path, opts?.authed ?? false, handler);
    }
    delete(path, handler, opts) {
        this.add('DELETE', path, opts?.authed ?? false, handler);
    }
    mount(prefix, sub, opts) {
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
    async handle(req, pathSegments, deps) {
        const method = req.method.toUpperCase();
        for (const route of this.routes) {
            if (route.method !== method)
                continue;
            if (route.pattern.length !== pathSegments.length)
                continue;
            const params = {};
            let matched = true;
            for (let i = 0; i < route.pattern.length; i++) {
                const pat = route.pattern[i];
                const seg = pathSegments[i];
                if (pat.startsWith(':')) {
                    params[pat.slice(1)] = decodeURIComponent(seg);
                }
                else if (pat !== seg) {
                    matched = false;
                    break;
                }
            }
            if (!matched)
                continue;
            try {
                let cachedUser = null;
                const requireUser = async () => {
                    if (cachedUser)
                        return cachedUser;
                    cachedUser = await loadUser(deps.db, deps.auth, deps.env);
                    return cachedUser;
                };
                if (route.authed) {
                    await requireUser();
                }
                const ctx = {
                    req,
                    params,
                    query: req.nextUrl.searchParams,
                    deps,
                    user: cachedUser,
                    requireUser,
                    async json() {
                        try {
                            const text = await req.text();
                            if (!text)
                                return {};
                            return JSON.parse(text);
                        }
                        catch {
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
                if (result instanceof Response)
                    return result;
                if (result === undefined)
                    return new NextResponse(null, { status: 204 });
                return NextResponse.json(result);
            }
            catch (err) {
                if (err instanceof ApiError) {
                    return NextResponse.json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
                }
                logger.error({ err, path: '/' + pathSegments.join('/') }, 'Unhandled API error');
                return NextResponse.json({ error: { code: 'internal_error', message: 'Something went wrong on our side. Please try again.' } }, { status: 500 });
            }
        }
        return NextResponse.json({ error: { code: 'not_found', message: 'That endpoint does not exist.' } }, { status: 404 });
    }
}
