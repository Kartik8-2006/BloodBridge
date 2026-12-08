import { z } from 'zod';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
export function notificationsRouter() {
    const r = new ApiRouter();
    r.get('/', async (ctx) => {
        const me = await ctx.requireUser();
        const d = ctx.deps;
        const { limit, cursor, unreadOnly } = parse(z.object({
            limit: z.coerce.number().int().min(1).max(50).default(20),
            cursor: z.string().optional(),
            unreadOnly: z.enum(['true', 'false']).default('false'),
        }), Object.fromEntries(ctx.query));
        const rows = await d.db.notification.findMany({
            where: { userId: me.id, ...(unreadOnly === 'true' ? { readAt: null } : {}) },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            take: limit + 1,
            ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        const items = rows.slice(0, limit);
        const unread = await d.db.notification.count({ where: { userId: me.id, readAt: null } });
        return { items, nextCursor: rows.length > limit ? items[items.length - 1].id : null, unread };
    });
    r.post('/read-all', async (ctx) => {
        const me = await ctx.requireUser();
        const result = await ctx.deps.db.notification.updateMany({ where: { userId: me.id, readAt: null }, data: { readAt: new Date() } });
        return { updated: result.count };
    });
    r.post('/:id/read', async (ctx) => {
        const me = await ctx.requireUser();
        const id = String(ctx.params.id ?? '');
        const result = await ctx.deps.db.notification.updateMany({
            where: { id, userId: me.id, readAt: null },
            data: { readAt: new Date() },
        });
        if (result.count === 0) {
            const exists = await ctx.deps.db.notification.findFirst({ where: { id, userId: me.id } });
            if (!exists)
                throw ApiError.notFound();
        }
        return { ok: true };
    });
    return r;
}
