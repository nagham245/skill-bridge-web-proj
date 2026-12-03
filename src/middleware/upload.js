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

// The browser-supplied MIME type can be faked, so check the file's first bytes too
const startsWith = (buf, bytes, offset = 0) => bytes.every((b, i) => buf[offset + i] === b);
const ZIP = [0x50, 0x4b, 0x03, 0x04]; // docx, pptx and xlsx are zip archives

const SIGNATURES = {
  'application/pdf': (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]), // %PDF-
  'image/png': (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'image/webp': (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  'text/plain': (b) => !b.subarray(0, 8192).includes(0), // text files contain no NUL bytes
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) => startsWith(b, ZIP),
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': (b) => startsWith(b, ZIP),
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': (b) => startsWith(b, ZIP),
};

const matchesSignature = (mimetype, buffer) => Boolean(buffer?.length && SIGNATURES[mimetype]?.(buffer));

// Runs after upload.single(): rejects empty files and files whose content does not match their type
const verifyFileContent = (req, res, next) => {
  if (!req.file) return next();
  if (!req.file.size) return next(new ApiError(400, 'The file is empty'));
  if (!matchesSignature(req.file.mimetype, req.file.buffer)) {
    return next(new ApiError(400, 'File content does not match its type'));
  }
  next();
};

module.exports = { upload, verifyFileContent, matchesSignature };