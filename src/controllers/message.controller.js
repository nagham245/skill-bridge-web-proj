const { z } = require('zod');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const { createMessage, messageSelect } = require('../services/message.service');

const listQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(30),
  before: z.coerce.number().int().positive().max(2147483647).optional(),
});

// Cursor pagination: pass ?before=<oldest message id you have> to load older ones
const listMessages = asyncHandler(async (req, res) => {
  const { limit, before } = listQuery.parse(req.query);

  const rows = await prisma.message.findMany({
    where: { projectId: req.access.project.id, ...(before && { id: { lt: before } }) },
    orderBy: { id: 'desc' },
    take: limit + 1,
    select: messageSelect,
  });

  const hasMore = rows.length > limit;
  const messages = rows.slice(0, limit).reverse(); // oldest first, ready to display

  res.json({
    success: true,
    data: { messages },
    pagination: { limit, hasMore, nextBefore: hasMore ? messages[0].id : null },
  });
});

const postMessage = asyncHandler(async (req, res) => {
  const message = await createMessage({
    projectId: req.access.project.id,
    user: req.user,
    content: req.body?.content,
  });
  res.status(201).json({ success: true, data: { message } });
});

module.exports = { listMessages, postMessage };