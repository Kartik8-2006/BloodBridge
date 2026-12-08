import { requireRole } from '../auth.js';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { adjustStock, applyStock, assertDirection, stockStatus } from '../services/inventory.js';
import { audit } from '../services/notify.js';
import { BLOOD_GROUPS, stockAdjustSchema, stockBatchSchema, thresholdSchema } from './schemas.js';
import { verifiedHospitalOf } from './staff.js';
export function inventoryRouter() {
    const r = new ApiRouter();
    r.get('/', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const items = await d.db.inventoryItem.findMany({ where: { hospitalId: h.id } });
        const units = new Map(items.map((i) => [i.bloodGroup, i.units]));
        const stock = BLOOD_GROUPS.map((bloodGroup) => {
            const u = units.get(bloodGroup) ?? 0;
            return { bloodGroup, units: u, status: stockStatus(u, h.lowStockThreshold) };
        });
        return { threshold: h.lowStockThreshold, total: stock.reduce((s, x) => s + x.units, 0), stock };
    });
    r.get('/log', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const rows = await d.db.inventoryLog.findMany({ where: { hospitalId: h.id }, orderBy: { createdAt: 'desc' }, take: 50 });
        return { log: rows.map((l) => ({ id: l.id, bloodGroup: l.bloodGroup, delta: l.delta, reason: l.reason, note: l.note, createdAt: l.createdAt })) };
    });
    r.post('/adjust', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const body = parse(stockAdjustSchema, await ctx.json());
        assertDirection(body.reason, body.delta);
        const result = await adjustStock(d.db, { hospitalId: h.id, bloodGroup: body.bloodGroup, delta: body.delta, reason: body.reason, note: body.note, actorId: me.id });
        await audit(d.db, me.id, 'inventory.adjust', 'Hospital', h.id, { bloodGroup: body.bloodGroup, delta: body.delta, reason: body.reason });
        return { units: result.units };
    });
    r.post('/batch', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const body = parse(stockBatchSchema, await ctx.json());
        const groups = body.changes.map((c) => c.bloodGroup);
        if (new Set(groups).size !== groups.length)
            throw ApiError.badRequest('Each blood group can appear once per save.');
        for (const c of body.changes)
            assertDirection(c.reason, c.delta);
        const { rows } = await applyStock(d.db, { hospitalId: h.id, actorId: me.id, changes: body.changes.map((c) => ({ ...c, note: c.note ?? body.note })) });
        await audit(d.db, me.id, 'inventory.batch', 'Hospital', h.id, { changes: body.changes.map((c) => ({ g: c.bloodGroup, d: c.delta, r: c.reason })) });
        return { stock: rows.map((row) => ({ bloodGroup: row.bloodGroup, units: row.units })) };
    });
    r.patch('/threshold', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const { lowStockThreshold } = parse(thresholdSchema, await ctx.json());
        await d.db.hospital.update({ where: { id: h.id }, data: { lowStockThreshold } });
        return { threshold: lowStockThreshold };
    });
    r.get('/status/:hospitalId', async (ctx) => {
        await ctx.requireUser();
        const d = ctx.deps;
        const h = await d.db.hospital.findUnique({ where: { id: String(ctx.params.hospitalId ?? '') } });
        if (!h || h.status !== 'VERIFIED')
            throw ApiError.notFound('Hospital not found.');
        const items = await d.db.inventoryItem.findMany({ where: { hospitalId: h.id } });
        const units = new Map(items.map((i) => [i.bloodGroup, i.units]));
        return { stock: BLOOD_GROUPS.map((bloodGroup) => ({ bloodGroup, status: stockStatus(units.get(bloodGroup) ?? 0, h.lowStockThreshold) })) };
    });
    return r;
}
