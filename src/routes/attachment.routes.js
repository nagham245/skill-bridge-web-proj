const express = require('express');
const { requireMember } = require('../middleware/projectAccess');
const { upload } = require('../middleware/upload');
const {
  uploadAttachment,
  listAttachments,
  deleteAttachment,
} = require('../controllers/attachment.controller');

const router = express.Router({ mergeParams: true });

router.use(requireMember);

router.get('/', listAttachments);
// requireMember runs BEFORE multer, so outsiders can't make the server buffer files
router.post('/', upload.single('file'), uploadAttachment);
router.delete('/:attachmentId', deleteAttachment);

module.exports = router;