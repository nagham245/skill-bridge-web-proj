const path = require('path');
const { z } = require('zod');
const prisma = require('../config/prisma');
const cloudinary = require('../config/cloudinary');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const attachmentIdParam = z.object({ attachmentId: z.coerce.number().int().positive().max(2147483647) });

const listQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

const attachmentSelect = {
  id: true,
  projectId: true,
  fileName: true,
  fileUrl: true,
  mimeType: true,
  size: true,
  createdAt: true,
  uploadedBy: { select: { id: true, name: true } },
};

const uploadBuffer = (buffer, options) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) =>
      err ? reject(err) : resolve(result)
    );
    stream.end(buffer);
  });

const uploadAttachment = asyncHandler(async (req, res) => {
  if (!req.file) throw new ApiError(400, 'No file uploaded (use the form field "file")');
  const projectId = req.access.project.id;

  let result;
  try {
    result = await uploadBuffer(req.file.buffer, {
      folder: `skillbridge/projects/${projectId}`,
      resource_type: 'auto',
    });
  } catch (err) {
    console.error('Cloudinary upload failed:', err.message);
    throw new ApiError(502, 'File storage error, please try again');
  }

  let attachment;
  try {
    attachment = await prisma.attachment.create({
      data: {
        projectId,
        uploadedById: req.user.id,
        fileName: path.basename(req.file.originalname).slice(0, 200),
        fileUrl: result.secure_url,
        publicId: result.public_id,
        resourceType: result.resource_type,
        mimeType: req.file.mimetype,
        size: req.file.size,
      },
      select: attachmentSelect,
    });
  } catch (err) {
    // don't leave an orphan file in cloud storage if the database insert fails
    await cloudinary.uploader
      .destroy(result.public_id, { resource_type: result.resource_type })
      .catch(() => {});
    throw err;
  }

  res.status(201).json({ success: true, data: { attachment } });
});

const listAttachments = asyncHandler(async (req, res) => {
  const { page, limit } = listQuery.parse(req.query);
  const where = { projectId: req.access.project.id };

  const [attachments, total] = await Promise.all([
    prisma.attachment.findMany({
      where,
      select: attachmentSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.attachment.count({ where }),
  ]);

  res.json({
    success: true,
    data: { attachments },
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

const deleteAttachment = asyncHandler(async (req, res) => {
  const { attachmentId } = attachmentIdParam.parse(req.params);
  const { project, isLeader } = req.access;

  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, projectId: project.id },
  });
  if (!attachment) throw new ApiError(404, 'Attachment not found');

  if (!isLeader && attachment.uploadedById !== req.user.id) {
    throw new ApiError(403, 'Only the uploader or the project leader can delete this file');
  }

  await prisma.attachment.delete({ where: { id: attachmentId } });
  await cloudinary.uploader
    .destroy(attachment.publicId, { resource_type: attachment.resourceType })
    .catch((err) => console.error('Cloudinary delete failed:', err.message));

  res.json({ success: true, message: 'File deleted' });
});

module.exports = { uploadAttachment, listAttachments, deleteAttachment };