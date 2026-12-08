import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '../auth.js';
import { ApiRouter } from '../http.js';
import { parse } from '../lib/validate.js';
import { BLOOD_GROUP_LABEL } from '../services/inventory.js';
import { audit } from '../services/notify.js';
import { verifiedHospitalOf } from './staff.js';
const range = z.object({
    from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});
const MAX_ROWS = 5000;
export const csvCell = (v) => {
    let s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
    if (/^[=+\-@\t\r]/.test(s))
        s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows) => rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
const sendCsv = (name, body) => new NextResponse('\uFEFF' + body, {
    headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${name}"`,
        'Cache-Control': 'no-store',
    },
});
const window = (q) => ({
    ...(q.from ? { gte: new Date(`${q.from}T00:00:00+05:30`) } : {}),
    ...(q.to ? { lt: new Date(new Date(`${q.to}T00:00:00+05:30`).getTime() + 86_400_000) } : {}),
});
export function exportsRouter() {
    const r = new ApiRouter();
    r.get('/donations.csv', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const q = parse(range, Object.fromEntries(ctx.query));
        const rows = await d.db.donation.findMany({
            where: { hospitalId: h.id, donatedAt: window(q) },
            orderBy: { donatedAt: 'desc' },
            take: MAX_ROWS,
            include: { donor: { select: { name: true } } },
        });
        await audit(d.db, me.id, 'export.donations', 'Hospital', h.id, { rows: rows.length });
        return sendCsv('donations.csv', csv([['Certificate', 'Donated at', 'Donor', 'Blood group', 'Units'], ...rows.map((x) => [x.certificateNo, x.donatedAt, x.donor.name, BLOOD_GROUP_LABEL[x.bloodGroup], x.units])]));
    });
    r.get('/inventory.csv', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const q = parse(range, Object.fromEntries(ctx.query));
        const rows = await d.db.inventoryLog.findMany({ where: { hospitalId: h.id, createdAt: window(q) }, orderBy: { createdAt: 'desc' }, take: MAX_ROWS });
        await audit(d.db, me.id, 'export.inventory', 'Hospital', h.id, { rows: rows.length });
        return sendCsv('inventory-log.csv', csv([['Date', 'Blood group', 'Change', 'Reason', 'Note'], ...rows.map((x) => [x.createdAt, BLOOD_GROUP_LABEL[x.bloodGroup], x.delta, x.reason, x.note])]));
    });
    return r;
}
