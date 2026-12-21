// Authentification JWT : le frontend envoie l'en-tête  Authorization: Bearer <token>
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { unauthorized, forbidden } from '../utils/HttpError.js';

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret); // vérifie signature + expiration
  } catch (err) {
    throw unauthorized(err.name === 'TokenExpiredError' ? 'Session expirée, reconnectez-vous' : 'Jeton invalide');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw unauthorized('Utilisateur introuvable');
  return user;
}

// Route réservée aux utilisateurs connectés -> 401 sinon
export const requireAuth = async (req, _res, next) => {
  try {
    const user = await userFromRequest(req);
    if (!user) throw unauthorized();
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

// Route publique qui personnalise la réponse si l'utilisateur est connecté
// (ex. « déjà inscrit ? »). Un jeton invalide est simplement ignoré.
export const optionalAuth = async (req, _res, next) => {
  try {
    req.user = (await userFromRequest(req)) || undefined;
  } catch {
    req.user = undefined;
  }
  next();
};

export const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(forbidden());
