const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const AppError = require('../utils/appError');

const UPLOAD_ROOT = path.resolve(__dirname, '../uploads/documents');

// Ensure upload directory exists outside any static/public directory
if (!fs.existsSync(UPLOAD_ROOT)) {
  fs.mkdirSync(UPLOAD_ROOT, { recursive: true });
}

const ALLOWED_MIME_TYPES = {
  'application/pdf': '.pdf',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_ROOT);
  },
  filename: (req, file, cb) => {
    const ext = ALLOWED_MIME_TYPES[file.mimetype] || '';
    const storageKey = `${crypto.randomUUID()}${ext}`;
    cb(null, storageKey);
  },
});

const fileFilter = (req, file, cb) => {
  if (!ALLOWED_MIME_TYPES[file.mimetype]) {
    return cb(
      new AppError(
        'Unsupported file type. Allowed formats: PDF, JPG, PNG, and WEBP.',
        400,
        'INVALID_FILE_TYPE'
      ),
      false
    );
  }
  return cb(null, true);
};

const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
}).single('file');

const handleDocumentUpload = (req, res, next) => {
  uploadMiddleware(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new AppError('File size must be 5 MB or smaller.', 400, 'FILE_TOO_LARGE'));
      }
      return next(new AppError(err.message, 400, 'UPLOAD_ERROR'));
    }
    return next(err);
  });
};

module.exports = {
  UPLOAD_ROOT,
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_BYTES,
  handleDocumentUpload,
};
