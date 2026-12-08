import { ApiError } from '../lib/errors.js';
/** The verified hospital a staff member works for. Inventory, camps and analytics are only for verified facilities. */
export async function verifiedHospitalOf(d, me) {
    if (!me.hospitalId)
        throw ApiError.badRequest('Link your hospital first.');
    const h = await d.db.hospital.findUnique({ where: { id: me.hospitalId } });
    if (!h)
        throw ApiError.notFound('Hospital not found.');
    if (h.status !== 'VERIFIED')
        throw ApiError.forbidden('This unlocks once your hospital is verified.');
    return h;
}
