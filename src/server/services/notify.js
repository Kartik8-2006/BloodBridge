import { realtime } from './realtime.js';
export async function notify(db, userId, input) {
    const created = await db.notification.create({
        data: { userId, type: input.type, title: input.title, body: input.body, data: input.data },
    });
    realtime().toUsers([userId], 'notification', { type: input.type });
    return created;
}
export async function notifyMany(db, userIds, input) {
    if (!userIds.length)
        return;
    await db.notification.createMany({
        data: userIds.map((userId) => ({ userId, type: input.type, title: input.title, body: input.body, data: input.data })),
    });
    realtime().toUsers(userIds, 'notification', { type: input.type });
}
export async function notifyAdmins(db, input) {
    const admins = await db.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    await notifyMany(db, admins.map((a) => a.id), input);
}
export async function audit(db, actorId, action, entity, entityId, meta) {
    await db.auditLog.create({ data: { actorId, action, entity, entityId, meta } });
}
