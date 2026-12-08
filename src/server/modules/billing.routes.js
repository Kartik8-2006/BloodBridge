import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireRole } from '../auth.js';
import { ApiRouter } from '../http.js';
import { ApiError } from '../lib/errors.js';
import { logger } from '../lib/logger.js';
import { parse } from '../lib/validate.js';
import { FREE_FEATURES, PRO_FEATURES, activatePayment, priceFor, subscriptionOf } from '../services/billing.js';
import { verifiedHospitalOf } from './staff.js';
const checkoutSchema = z.object({ interval: z.enum(['MONTHLY', 'YEARLY']) });
const verifySchema = z.object({
    orderId: z.string().min(5).max(64),
    paymentId: z.string().min(5).max(64),
    signature: z.string().min(10).max(200),
});
export function billingRouter() {
    const r = new ApiRouter();
    r.get('/', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        if (!me.hospitalId)
            throw ApiError.badRequest('Link your hospital first.');
        const sub = await subscriptionOf(d.db, me.hospitalId);
        const payments = await d.db.payment.findMany({ where: { hospitalId: me.hospitalId, status: 'PAID' }, orderBy: { paidAt: 'desc' }, take: 10 });
        return {
            billingEnabled: d.payments.enabled,
            subscription: sub,
            plans: {
                free: { features: FREE_FEATURES },
                pro: { features: PRO_FEATURES, monthlyPaise: priceFor(d.env, 'MONTHLY'), yearlyPaise: priceFor(d.env, 'YEARLY') },
            },
            payments: payments.map((p) => ({ id: p.id, amount: p.amount, currency: p.currency, interval: p.interval, paidAt: p.paidAt })),
        };
    });
    r.post('/checkout', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const h = await verifiedHospitalOf(d, me);
        if (!d.payments.enabled)
            throw ApiError.badRequest('Billing is not switched on for this deployment.');
        const { interval } = parse(checkoutSchema, await ctx.json());
        const amount = priceFor(d.env, interval);
        const receipt = `bb_${h.id.slice(-8)}_${Date.now().toString(36)}`;
        const order = await d.payments.createOrder({ amountPaise: amount, receipt, notes: { hospitalId: h.id, interval } });
        await d.db.payment.create({ data: { hospitalId: h.id, userId: me.id, orderId: order.id, amount, interval } });
        return NextResponse.json({
            orderId: order.id,
            amount,
            currency: 'INR',
            keyId: d.payments.keyId,
            name: 'BloodBridge Pro',
            description: interval === 'MONTHLY' ? 'Pro plan, 1 month' : 'Pro plan, 1 year',
            prefill: { name: me.name, email: me.email },
        }, { status: 201 });
    });
    r.post('/verify', async (ctx) => {
        const me = requireRole(await ctx.requireUser(), 'HOSPITAL');
        const d = ctx.deps;
        const body = parse(verifySchema, await ctx.json());
        const payment = await d.db.payment.findUnique({ where: { orderId: body.orderId } });
        if (!payment || payment.hospitalId !== me.hospitalId)
            throw ApiError.notFound('Payment not found.');
        if (!d.payments.verifyPayment(body.orderId, body.paymentId, body.signature)) {
            throw ApiError.badRequest('We could not verify this payment. If money was deducted it will be applied automatically within a few minutes.');
        }
        await activatePayment(d, body.orderId, body.paymentId);
        return { subscription: await subscriptionOf(d.db, payment.hospitalId) };
    });
    // Razorpay webhook (no user session, verified by HMAC signature over raw body).
    r.post('/webhook', async (ctx) => {
        const d = ctx.deps;
        const rawBuf = await ctx.rawBody();
        const raw = rawBuf.toString('utf8');
        const signature = ctx.req.headers.get('x-razorpay-signature') ?? '';
        if (!d.payments.verifyWebhook(raw, signature)) {
            return NextResponse.json({ error: { code: 'bad_signature', message: 'Invalid signature.' } }, { status: 400 });
        }
        try {
            const event = JSON.parse(raw);
            const entity = event.payload?.payment?.entity;
            if ((event.event === 'payment.captured' || event.event === 'order.paid') && entity?.order_id && entity.id) {
                const known = await d.db.payment.findUnique({ where: { orderId: entity.order_id } });
                if (known)
                    await activatePayment(d, entity.order_id, entity.id);
            }
        }
        catch (err) {
            logger.error({ err }, 'billing webhook failed');
            return NextResponse.json({ error: { code: 'webhook_failed', message: 'Could not process.' } }, { status: 500 });
        }
        return { ok: true };
    });
    return r;
}
