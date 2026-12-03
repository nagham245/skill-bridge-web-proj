const express = require('express');
const { requireMember } = require('../middleware/projectAccess');
const { upload, verifyFileContent } = require('../middleware/upload');
const ApiError = require('../utils/ApiError');
const { isCloudinaryConfigured } = require('../config/env');
const {
  uploadAttachment,
  listAttachments,
  deleteAttachment,
} = require('../controllers/attachment.controller');

const router = express.Router({ mergeParams: true });

router.use(requireMember);

router.get('/', listAttachments);
// requireMember runs BEFORE multer, so outsiders can't make the server buffer files
// fail fast, before buffering the file, when cloud storage credentials are missing
const requireStorage = (req, res, next) =>
  isCloudinaryConfigured() ? next() : next(new ApiError(503, 'File storage is not configured'));

router.post('/', requireStorage, upload.single('file'), verifyFileContent, uploadAttachment);
router.delete('/:attachmentId', deleteAttachment);

module.exports = router;