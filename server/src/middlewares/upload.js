// Bonus F15 : téléversement de l'affiche d'un événement (Multer)
import multer from 'multer';
import path from 'node:path';
import crypto from 'node:crypto';
import { badRequest } from '../utils/HttpError.js';

export const UPLOAD_DIR = path.resolve('uploads');

// L'extension est déduite du type MIME validé, JAMAIS du nom envoyé par l'utilisateur :
// sinon un fichier "affiche.html" déclaré image/png serait servi comme une page HTML (XSS).
const EXTENSIONS = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const storage = multer.diskStorage({
  destination: UPLOAD_DIR,
  filename: (_req, file, cb) => {
    cb(null, `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${EXTENSIONS[file.mimetype]}`);
  },
});

export const uploadImage = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = Boolean(EXTENSIONS[file.mimetype]);
    cb(ok ? null : badRequest('Format accepté : JPEG, PNG ou WebP'), ok);
  },
}).single('image');
