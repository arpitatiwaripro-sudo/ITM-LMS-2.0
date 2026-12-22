const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const { httpError } = require('../utils/helpers');

const MB = 1024 * 1024;
const KINDS = {
  image: { exts: ['.jpg', '.jpeg', '.png', '.webp'], max: 3 * MB },
  attachment: { exts: ['.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx'], max: 5 * MB },
  evidence: { exts: ['.jpg', '.jpeg', '.png', '.pdf', '.doc', '.docx', '.mp4', '.mov', '.webm'], max: 25 * MB },
  document: { exts: ['.pdf', '.ppt', '.pptx', '.doc', '.docx', '.xls', '.xlsx', '.jpg', '.jpeg', '.png'], max: 20 * MB },
};
const root = path.join(__dirname, '..', 'uploads');

// upload('materials', 'document') -> multer middleware reading one file from the form field "file"
exports.upload = (dest, kind) => {
  const { exts, max } = KINDS[kind];
  const dir = path.join(root, dest);
  fs.mkdirSync(dir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: (req, file, cb) => cb(null, dir),
      filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
    }),
    limits: { fileSize: max, files: 1 },
    fileFilter: (req, file, cb) =>
      exts.includes(path.extname(file.originalname).toLowerCase()) ? cb(null, true) : cb(httpError(400, `File type not allowed. Allowed: ${exts.join(', ')}`)),
  }).single('file');
};
exports.fileInfo = (dest, f) => ({ path: `${dest}/${f.filename}`, originalName: f.originalname, mimeType: f.mimetype });
exports.removeFile = (rel) => { if (rel) fs.unlink(path.join(root, rel), () => {}); };
exports.uploadsRoot = root;
