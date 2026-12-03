const { z } = require('zod');
const prisma = require('../config/prisma');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const idParam = z.object({ id: z.coerce.number().int().positive().max(2147483647) });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unread: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});

const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, unread } = listQuery.parse(req.query);
  const where = { userId: req.user.id, ...(unread && { isRead: false }) };

  const [notifications, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId: req.user.id, isRead: false } }),
  ]);

  res.json({
    success: true,
    data: { notifications, unreadCount },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const markRead = asyncHandler(async (req, res) => {
  const { id } = idParam.parse(req.params);
  const { count } = await prisma.notification.updateMany({
    where: { id, userId: req.user.id },
    data: { isRead: true },
  });
  if (count === 0) throw new ApiError(404, 'Notification not found');
  res.json({ success: true, message: 'Marked as read' });
});

const markAllRead = asyncHandler(async (req, res) => {
  const { count } = await prisma.notification.updateMany({
    where: { userId: req.user.id, isRead: false },
    data: { isRead: true },
  });
  res.json({ success: true, data: { updated: count } });
});

module.exports = { listNotifications, markRead, markAllRead }; 