import { z } from 'zod';
import { requireRole } from '../auth.js';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { parse } from '../lib/validate.js';
import { ensureAreaSynced } from '../services/osm-sync.js';
import { serializeDonor } from './presenters.js';
import { donorFields } from './schemas.js';
export function donorsRouter() {
    const r = new ApiRouter();
    r.get('/me', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const profile = await ctx.deps.db.donorProfile.findUnique({ where: { userId: me.id } });
        if (!profile)
            throw ApiError.notFound('Donor profile not found.');
        return serializeDonor(profile);
    });
    r.put('/me', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const d = ctx.deps;
        const body = parse(donorFields, await ctx.json());
        const profile = await d.db.donorProfile.update({
            where: { userId: me.id },
            data: {
                bloodGroup: body.bloodGroup,
                dateOfBirth: body.dateOfBirth,
                gender: body.gender,
                weightKg: body.weightKg,
                city: body.city,
                addressLine: body.addressLine ?? null,
                lat: body.lat,
                lng: body.lng,
                lastDonationAt: body.lastDonationAt ?? null,
                health: body.health,
            },
        });
        await d.db.user.update({ where: { id: me.id }, data: { city: body.city } });
        ensureAreaSynced(d.db, d.overpass, body.lat, body.lng).catch((err) => logger.warn({ err }, 'OSM warm-up failed'));
        return serializeDonor(profile);
    });
    r.patch('/me/availability', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const { available } = parse(z.object({ available: z.boolean() }), await ctx.json());
        const profile = await ctx.deps.db.donorProfile.update({ where: { userId: me.id }, data: { available } });
        return serializeDonor(profile);
    });
    return r;
}
