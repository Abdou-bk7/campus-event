// Contrôleurs : lisent la requête, appellent le service, renvoient la réponse HTTP.
import * as authService from '../services/auth.service.js';

export async function register(req, res) {
  const user = await authService.register(req.body);
  res.status(201).json({ user });
}

export async function login(req, res) {
  const { token, user } = await authService.login(req.body);
  res.json({ token, user });
}

export async function me(req, res) {
  res.json({ user: req.user });
}

export async function updateProfile(req, res) {
  const { user, token } = await authService.updateProfile(req.user._id, req.body);
  res.json(token ? { user, token } : { user });
}
