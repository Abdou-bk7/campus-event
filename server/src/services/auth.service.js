import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { conflict, unauthorized, notFound, unprocessable } from '../utils/HttpError.js';

const SALT_ROUNDS = 10;

export const hashPassword = (plain) => bcrypt.hash(plain, SALT_ROUNDS);

// Le jeton contient uniquement l'identifiant (sub) et le rôle : jamais de données sensibles.
export const signToken = (user) =>
  jwt.sign({ sub: user._id.toString(), role: user.role, ver: user.tokenVersion ?? 0 }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });

export async function register({ name, email, password, field }) {
  if (await User.exists({ email })) throw conflict('Un compte existe déjà avec cet email');
  const user = await User.create({ name, email, field, password: await hashPassword(password) });
  return user; // toJSON retire le mot de passe
}

export async function login({ email, password }) {
  // password est en select:false, on le demande explicitement ici
  const user = await User.findOne({ email }).select('+password +tokenVersion');
  // Même message dans les deux cas : on ne révèle pas si l'email existe
  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw unauthorized('Email ou mot de passe incorrect');
  }
  return { token: signToken(user), user };
}

// F12 : modifier son profil (nom, filière, mot de passe)
export async function updateProfile(userId, { name, field, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password +tokenVersion');
  if (!user) throw notFound('Utilisateur introuvable');

  if (newPassword) {
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw unprocessable('Mot de passe actuel incorrect'); // 422 et non 401 : la session reste valide
    }
    user.password = await hashPassword(newPassword);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1; // déconnecte les autres sessions
  }
  if (name !== undefined) user.name = name;
  if (field !== undefined) user.field = field;
  await user.save();
  // Après un changement de mot de passe, la session courante reçoit un nouveau jeton
  return { user, token: newPassword ? signToken(user) : undefined };
}
