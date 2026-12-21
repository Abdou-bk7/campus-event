// Middleware d'erreurs centralisé : toutes les erreurs finissent ici
// et sont transformées en réponse JSON { message, details? } avec le bon code HTTP.
import mongoose from 'mongoose';
import multer from 'multer';
import { HttpError } from '../utils/HttpError.js';

export const notFoundHandler = (req, _res, next) =>
  next(new HttpError(404, `Route introuvable : ${req.method} ${req.originalUrl}`));

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  let status = 500;
  let message = 'Erreur interne du serveur';
  let details;

  if (err instanceof HttpError) {
    ({ status, message, details } = err);
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 422;
    details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    message = details[0]?.message || 'Données invalides';
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'Identifiant invalide';
  } else if (err?.code === 11000) {
    status = 409;
    message = 'Cette valeur existe déjà';
  } else if (err instanceof multer.MulterError) {
    status = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Image trop volumineuse (2 Mo max)' : err.message;
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'JSON invalide';
  }

  if (status === 500) console.error(err);
  res.status(status).json(details ? { message, details } : { message });
};
