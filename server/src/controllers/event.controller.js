import * as eventService from '../services/event.service.js';
import * as registrationService from '../services/registration.service.js';
import * as commentService from '../services/comment.service.js';
import * as favoriteService from '../services/favorite.service.js';
import { badRequest } from '../utils/HttpError.js';

const id = (req) => req.validated.params.id;

export async function list(req, res) {
  res.json(await eventService.listUpcoming(req.validated.query));
}

export async function detail(req, res) {
  const event = await eventService.getById(id(req));
  res.json(eventService.toPublic(event, req.user));
}

export async function create(req, res) {
  const event = await eventService.create(req.body, req.user);
  res.status(201).json(eventService.toPublic(event, req.user));
}

export async function update(req, res) {
  const event = await eventService.update(id(req), req.body, req.user);
  res.json(eventService.toPublic(event, req.user));
}

export async function remove(req, res) {
  await eventService.remove(id(req), req.user);
  res.status(204).end();
}

export async function uploadImage(req, res) {
  if (!req.file) throw badRequest('Aucune image reçue (champ "image")');
  try {
    const event = await eventService.setImage(req.event, req.file.filename);
    res.json(eventService.toPublic(event, req.user));
  } catch (err) {
    await eventService.removeUpload(req.file.filename); // pas de fichier orphelin en cas d'erreur
    throw err;
  }
}

// Middleware placé AVANT Multer : on vérifie les droits (404 / 403) avant
// d'écrire le moindre fichier sur le disque.
export async function canManageEvent(req, _res, next) {
  req.event = await eventService.getManageable(id(req), req.user);
  next();
}

export async function exportCsv(req, res) {
  const { filename, csv } = await eventService.participantsCsv(id(req), req.user);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(csv);
}

// ----- Inscriptions -----
export async function register(req, res) {
  const event = await registrationService.register(id(req), req.user);
  res.status(201).json(eventService.toPublic(event, req.user));
}

export async function unregister(req, res) {
  await registrationService.unregister(id(req), req.user);
  res.status(204).end();
}

// ----- Commentaires -----
export async function listComments(req, res) {
  res.json(await commentService.listForEvent(id(req)));
}

export async function addComment(req, res) {
  const comment = await commentService.create(id(req), req.user, req.body.text);
  res.status(201).json(comment);
}

// ----- Favoris -----
export async function addFavorite(req, res) {
  await favoriteService.add(id(req), req.user);
  res.status(204).end();
}

export async function removeFavorite(req, res) {
  await favoriteService.remove(id(req), req.user);
  res.status(204).end();
}
