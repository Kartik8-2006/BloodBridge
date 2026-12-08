import { NextResponse } from 'next/server';
import { z } from 'zod';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
export function publicRouter() {
    const r = new ApiRouter();
    r.get('/health', async ({ deps: d }) => {
        await d.db.$queryRaw `SELECT 1`;
        return { status: 'ok', time: new Date().toISOString() };
    });
    r.get('/public/stats', async ({ deps: d }) => {
        const [donors, verified, listed, cities, donations] = await Promise.all([
            d.db.donorProfile.count(),
            d.db.hospital.count({ where: { status: 'VERIFIED' } }),
            d.db.hospital.count({ where: { OR: [{ source: 'OSM' }, { status: 'VERIFIED' }] } }),
            d.db.donorProfile.groupBy({ by: ['city'] }).then((rows) => rows.length),
            d.db.donation.count(),
        ]);
        return { donors, verifiedHospitals: verified, listedFacilities: listed, cities, donations };
    });
    r.get('/public/network', async ({ deps: d }) => {
        const rows = await d.db.hospital.findMany({
            where: { status: 'VERIFIED' },
            orderBy: { verifiedAt: 'desc' },
            take: 4,
            select: { id: true, name: true, city: true, state: true, type: true, hasEmergency: true, verifiedAt: true },
        });
        return { items: rows };
    });
    const subscribeSchema = z.object({
        email: z.string().trim().max(160).toLowerCase().pipe(z.email('Enter a valid email address')),
        name: z.string().trim().max(80).optional(),
        city: z.string().trim().max(80).optional(),
    });
    r.post('/public/subscribe', async (ctx) => {
        const body = parse(subscribeSchema, await ctx.json());
        await ctx.deps.db.subscriber.upsert({ where: { email: body.email }, create: body, update: {} });
        return NextResponse.json({ ok: true }, { status: 201 });
    });
    r.get('/public/certificates/:no', async ({ params, deps: d }) => {
        const no = String(params.no ?? '').trim().toUpperCase();
        if (!/^BB-\d{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(no))
            throw ApiError.notFound('No certificate with that number.');
        const x = await d.db.donation.findUnique({
            where: { certificateNo: no },
            include: { donor: { select: { name: true } }, hospital: { select: { name: true, city: true } } },
        });
        if (!x)
            throw ApiError.notFound('No certificate with that number.');
        const parts = x.donor.name.trim().split(/\s+/);
        const donor = parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0];
        return {
            valid: true,
            certificateNo: x.certificateNo,
            donor,
            bloodGroup: x.bloodGroup,
            units: x.units,
            donatedAt: x.donatedAt,
            hospital: x.hospital.name,
            city: x.hospital.city,
        };
    });
    return r;
}
