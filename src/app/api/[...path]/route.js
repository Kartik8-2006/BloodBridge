import { getApiRouter } from '@/server/api';
import { getDeps } from '@/server/context';
async function handler(req, context) {
    const { path } = await context.params;
    return getApiRouter().handle(req, path, getDeps());
}
export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
