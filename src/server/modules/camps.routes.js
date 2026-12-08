import { NextResponse } from 'next/server';
import { requireRole } from '../auth.js';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { boundingBox, haversineKm } from '../lib/geo.js';
import { parse } from '../lib/validate.js';
import { FREE_ACTIVE_CAMPS, hasPro } from '../services/billing.js';
import { evaluateEligibility, healthSchema } from '../services/eligibility.js';
import { adjustStock } from '../services/inventory.js';
import { certificateNumber } from '../services/matching.js';
import { audit, notify, notifyMany } from '../services/notify.js';
import { attendanceSchema, campSchema } from './schemas.js';
import { verifiedHospitalOf } from './staff.js';
const MAX_CAMP_ALERTS = 300;
const ALERT_RADIUS_KM = 30;
function present(c, registered) {
    return {
        id: c.id,
        title: c.title,
        description: c.description,
        venue: c.venue,
        city: c.city,
        lat: c.lat,
        lng: c.lng,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        capacity: c.capacity,
        registered,
        spotsLeft: Math.max(0, c.capacity - registered),
        status: c.status,
        hospital: { id: c.hospital.id, name: c.hospital.name, city: c.hospital.city, phone: c.hospital.phone },
    };
}
const sweepCamps = (d) => d.db.camp.updateMany({ where: { status: 'SCHEDULED', endsAt: { lt: new Date() } }, data: { status: 'COMPLETED' } });
async function registeredCounts(d, campIds) {
    if (!campIds.length)
        return new Map();
    const rows = await d.db.campRegistration.groupBy({
        by: ['campId'],
        where: { campId: { in: campIds }, status: { in: ['REGISTERED', 'ATTENDED'] } },
        _count: true,
    });
    return new Map(rows.map((x) => [x.campId, x._count]));
}
export function campsRouter() {
    const r = new ApiRouter();
    r.get('/', async ({ query, deps: d }) => {
        await sweepCamps(d);
        const city = (query.get('city') ?? '').trim().slice(0, 80);
        const camps = await d.db.camp.findMany({
            where: {
                status: 'SCHEDULED',
                endsAt: { gt: new Date() },
                hospital: { status: 'VERIFIED' },
                ...(city ? { city: { contains: city, mode: 'insensitive' } } : {}),
            },
            include: { hospital: true },
            orderBy: { startsAt: 'asc' },
            take: 60,
        });
        const counts = await registeredCounts(d, camps.map((c) => c.id));
        return { camps: camps.map((c) => present(c, counts.get(c.id) ?? 0)) };
    });
    r.get('/mine', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const d = ctx.deps;
        await sweepCamps(d);
        const regs = await d.db.campRegistration.findMany({
            where: { donorId: me.id },
            include: { camp: { include: { hospital: true } } },
            orderBy: { camp: { startsAt: 'desc' } },
            take: 50,
        });
        const counts = await registeredCounts(d, regs.map((x) => x.campId));
        return { registrations: regs.map((x) => ({ id: x.id, status: x.status, camp: present(x.camp, counts.get(x.campId) ?? 0) })) };
    });
    r.get('/managed', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        await sweepCamps(d);
        const h = await verifiedHospitalOf(d, me);
        const camps = await d.db.camp.findMany({
            where: { hospitalId: h.id },
            include: { hospital: true },
            orderBy: { startsAt: 'desc' },
            take: 50,
        });
        const counts = await registeredCounts(d, camps.map((c) => c.id));
        return { camps: camps.map((c) => present(c, counts.get(c.id) ?? 0)) };
    });
    r.post('/', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        const body = parse(campSchema, await ctx.json());
        if (!(await hasPro(d, h.id))) {
            const active = await d.db.camp.count({ where: { hospitalId: h.id, status: 'SCHEDULED', endsAt: { gt: new Date() } } });
            if (active >= FREE_ACTIVE_CAMPS) {
                throw new ApiError(402, 'plan_required', `The free plan allows ${FREE_ACTIVE_CAMPS} active camps at a time. Upgrade to Pro for unlimited camps.`);
            }
        }
        const lat = body.lat ?? h.lat;
        const lng = body.lng ?? h.lng;
        const city = body.city ?? h.city ?? 'Unknown';
        const camp = await d.db.camp.create({
            data: {
                hospitalId: h.id,
                createdById: me.id,
                title: body.title,
                description: body.description ?? null,
                venue: body.venue,
                city,
                lat,
                lng,
                startsAt: body.startsAt,
                endsAt: body.endsAt,
                capacity: body.capacity,
            },
            include: { hospital: true },
        });
        await audit(d.db, me.id, 'camp.create', 'Camp', camp.id);
        const box = boundingBox(lat, lng, ALERT_RADIUS_KM);
        const nearby = await d.db.donorProfile.findMany({
            where: { available: true, lat: { gte: box.minLat, lte: box.maxLat }, lng: { gte: box.minLng, lte: box.maxLng }, user: { status: 'ACTIVE' } },
            select: { userId: true, lat: true, lng: true },
        });
        const ids = nearby
            .filter((x) => haversineKm(lat, lng, x.lat, x.lng) <= ALERT_RADIUS_KM)
            .slice(0, MAX_CAMP_ALERTS)
            .map((x) => x.userId);
        await notifyMany(d.db, ids, {
            type: 'CAMP_NEW',
            title: 'Blood donation camp near you',
            body: `${camp.title} at ${camp.venue}, ${camp.city}. Register to reserve your spot.`,
            data: { campId: camp.id },
        });
        return NextResponse.json({ camp: present(camp, 0), alerted: ids.length }, { status: 201 });
    });
    r.get('/:id', async ({ params, deps: d }) => {
        await sweepCamps(d);
        const c = await d.db.camp.findUnique({ where: { id: String(params.id ?? '') }, include: { hospital: true } });
        if (!c || c.hospital.status !== 'VERIFIED')
            throw ApiError.notFound('Camp not found.');
        const counts = await registeredCounts(d, [c.id]);
        return { camp: present(c, counts.get(c.id) ?? 0) };
    });
    r.post('/:id/cancel', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const camp = await d.db.camp.findUnique({ where: { id: String(ctx.params.id ?? '') } });
        if (!camp || camp.hospitalId !== me.hospitalId)
            throw ApiError.notFound('Camp not found.');
        if (camp.status !== 'SCHEDULED')
            throw ApiError.conflict('Only a scheduled camp can be cancelled.');
        await d.db.camp.update({ where: { id: camp.id }, data: { status: 'CANCELLED' } });
        const regs = await d.db.campRegistration.findMany({ where: { campId: camp.id, status: 'REGISTERED' }, select: { donorId: true } });
        await notifyMany(d.db, regs.map((x) => x.donorId), {
            type: 'CAMP_UPDATE',
            title: 'Camp cancelled',
            body: `${camp.title} has been cancelled by the organiser.`,
            data: { campId: camp.id },
        });
        await audit(d.db, me.id, 'camp.cancel', 'Camp', camp.id);
        return { ok: true };
    });
    r.get('/:id/registrations', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const camp = await d.db.camp.findUnique({ where: { id: String(ctx.params.id ?? '') } });
        if (!camp || camp.hospitalId !== me.hospitalId)
            throw ApiError.notFound('Camp not found.');
        const regs = await d.db.campRegistration.findMany({
            where: { campId: camp.id, status: { not: 'CANCELLED' } },
            include: { donor: { include: { donorProfile: true } } },
            orderBy: { createdAt: 'asc' },
        });
        return {
            registrations: regs.map((x) => ({
                id: x.id,
                status: x.status,
                donorName: x.donor.name,
                bloodGroup: x.donor.donorProfile?.bloodGroup ?? null,
                registeredAt: x.createdAt,
            })),
        };
    });
    r.post('/:id/registrations/:regId/attendance', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const { status } = parse(attendanceSchema, await ctx.json());
        const camp = await d.db.camp.findUnique({ where: { id: String(ctx.params.id ?? '') } });
        if (!camp || camp.hospitalId !== me.hospitalId)
            throw ApiError.notFound('Camp not found.');
        if (camp.status === 'CANCELLED')
            throw ApiError.conflict('This camp was cancelled.');
        if (camp.startsAt.getTime() > Date.now())
            throw ApiError.conflict('Attendance can be recorded once the camp has started.');
        const reg = await d.db.campRegistration.findUnique({
            where: { id: String(ctx.params.regId ?? '') },
            include: { donor: { include: { donorProfile: true } } },
        });
        if (!reg || reg.campId !== camp.id)
            throw ApiError.notFound('Registration not found.');
        if (reg.status !== 'REGISTERED')
            throw ApiError.conflict('Attendance was already recorded for this donor.');
        if (status === 'NO_SHOW') {
            await d.db.campRegistration.update({ where: { id: reg.id }, data: { status: 'NO_SHOW' } });
            return { status: 'NO_SHOW' };
        }
        const profile = reg.donor.donorProfile;
        if (!profile)
            throw ApiError.badRequest('This donor has no donor profile.');
        const now = new Date();
        const donation = await d.db.$transaction(async (tx) => {
            await tx.campRegistration.update({ where: { id: reg.id }, data: { status: 'ATTENDED' } });
            await tx.donorProfile.update({ where: { id: profile.id }, data: { lastDonationAt: now } });
            return tx.donation.create({
                data: { certificateNo: certificateNumber(now), donorId: reg.donorId, hospitalId: camp.hospitalId, bloodGroup: profile.bloodGroup, units: 1, donatedAt: now, verifiedById: me.id },
            });
        });
        await adjustStock(d.db, { hospitalId: camp.hospitalId, bloodGroup: profile.bloodGroup, delta: 1, reason: 'RECEIVED', note: `Camp: ${camp.title}`, actorId: me.id });
        await notify(d.db, reg.donorId, {
            type: 'DONATION_COMPLETE',
            title: 'Thank you for donating',
            body: `Your donation at ${camp.title} is recorded. Certificate ${donation.certificateNo}.`,
            data: { donationId: donation.id },
        });
        await audit(d.db, me.id, 'camp.attendance', 'CampRegistration', reg.id, { certificateNo: donation.certificateNo });
        return { status: 'ATTENDED', certificateNo: donation.certificateNo };
    });
    r.post('/:id/register', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const d = ctx.deps;
        await sweepCamps(d);
        const camp = await d.db.camp.findUnique({ where: { id: String(ctx.params.id ?? '') }, include: { hospital: true } });
        if (!camp || camp.hospital.status !== 'VERIFIED')
            throw ApiError.notFound('Camp not found.');
        if (camp.status !== 'SCHEDULED' || camp.endsAt.getTime() < Date.now())
            throw ApiError.conflict('Registration for this camp is closed.');
        const profile = await d.db.donorProfile.findUnique({ where: { userId: me.id } });
        if (!profile)
            throw ApiError.badRequest('Complete your donor profile first.');
        const health = healthSchema.safeParse(profile.health);
        const eligibility = evaluateEligibility({
            dateOfBirth: profile.dateOfBirth,
            gender: profile.gender,
            weightKg: profile.weightKg,
            lastDonationAt: profile.lastDonationAt,
            health: health.success ? health.data : healthSchema.parse({}),
        }, camp.startsAt);
        if (!health.success || !eligibility.eligible)
            throw new ApiError(409, 'not_eligible', eligibility.reasons[0] ?? 'You will not be eligible to donate on that date.');
        const existing = await d.db.campRegistration.findUnique({ where: { campId_donorId: { campId: camp.id, donorId: me.id } } });
        if (existing && existing.status !== 'CANCELLED')
            throw ApiError.conflict('You are already registered for this camp.', 'already_registered');
        const out = await d.db.$transaction(async (tx) => {
            const taken = await tx.campRegistration.count({ where: { campId: camp.id, status: { in: ['REGISTERED', 'ATTENDED'] } } });
            if (taken >= camp.capacity)
                throw ApiError.conflict('This camp is full.', 'camp_full');
            return existing
                ? tx.campRegistration.update({ where: { id: existing.id }, data: { status: 'REGISTERED' } })
                : tx.campRegistration.create({ data: { campId: camp.id, donorId: me.id } });
        });
        return NextResponse.json({ registration: { id: out.id, status: out.status } }, { status: 201 });
    });
    r.delete('/:id/register', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'DONOR');
        const d = ctx.deps;
        const reg = await d.db.campRegistration.findUnique({ where: { campId_donorId: { campId: String(ctx.params.id ?? ''), donorId: me.id } } });
        if (!reg || reg.status !== 'REGISTERED')
            throw ApiError.notFound('You are not registered for this camp.');
        await d.db.campRegistration.update({ where: { id: reg.id }, data: { status: 'CANCELLED' } });
        return { ok: true };
    });
    return r;
}
