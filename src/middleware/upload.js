const multer = require('multer');
const path = require('path');
const ApiError = require('../utils/ApiError');

const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

const ALLOWED = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
  'text/plain': ['.txt'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
};

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_SIZE, files: 1 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = ALLOWED[file.mimetype];
    if (!allowedExts || !allowedExts.includes(ext)) {
      return cb(new ApiError(400, 'File type not allowed. Allowed: PDF, PNG, JPG, WEBP, TXT, DOCX, PPTX, XLSX'));
    }
    cb(null, true);
  },
});

module.exports = { upload };