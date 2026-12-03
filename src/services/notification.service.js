const prisma = require('../config/prisma');
const { emitToUser } = require('../utils/realtime');

// Notifications are best-effort: they run after the main action has been saved,
// so a failure here is logged and never turns that action into an error response.

// Saves a notification and pushes it live to the user's personal socket room.
// The emitted payload is the same row that GET /api/v1/notifications returns.
// Returns the notification, or null if it could not be created.
async function createNotification({ userId, type, message, link = null }) {
  try {
    const notification = await prisma.notification.create({
      data: { userId, type, message, link },
    });

    emitToUser(userId, 'notification:new', notification);
    return notification;
  } catch (err) {
    console.error(`Notification failed (${type} for user ${userId}):`, err.message);
    return null;
  }
}

// Notifies several users at once (used for new chat messages).
// collapse: skip users who already have an UNREAD notification of the same type
// and link, so a busy chat leaves one "New messages in ..." entry instead of one per message.
// Returns the created notifications, or [] if none were created.
async function notifyMany(userIds, { type, message, link = null, collapse = false }) {
  let targets = [...new Set(userIds)];
  if (!targets.length) return [];

  try {
    if (collapse) {
      const existing = await prisma.notification.findMany({
        where: { userId: { in: targets }, type, link, isRead: false },
        select: { userId: true },
      });
      const alreadyNotified = new Set(existing.map((n) => n.userId));
      targets = targets.filter((id) => !alreadyNotified.has(id));
      if (!targets.length) return [];
    }

    const notifications = await prisma.notification.createManyAndReturn({
      data: targets.map((userId) => ({ userId, type, message, link })),
    });

    notifications.forEach((n) => emitToUser(n.userId, 'notification:new', n));
    return notifications;
  } catch (err) {
    console.error(`Notifications failed (${type} for ${targets.length} users):`, err.message);
    return [];
  }
}

module.exports = { createNotification, notifyMany };
