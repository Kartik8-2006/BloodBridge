import type { NextRequest } from 'next/server';
import { getApiRouter } from '@/server/api';
import { getDeps } from '@/server/context';

async function handler(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return getApiRouter().handle(req, path, getDeps());
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;

