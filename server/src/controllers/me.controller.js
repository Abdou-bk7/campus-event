import * as registrationService from '../services/registration.service.js';
import * as eventService from '../services/event.service.js';
import * as favoriteService from '../services/favorite.service.js';
import * as commentService from '../services/comment.service.js';

export async function myRegistrations(req, res) {
  const events = await registrationService.listForUser(req.user);
  res.json(events.map((e) => eventService.toPublic(e, req.user)));
}

export async function myEvents(req, res) {
  res.json(await eventService.listMine(req.user));
}

export async function myFavorites(req, res) {
  const events = await favoriteService.list(req.user);
  const user = { ...req.user.toObject(), favorites: events.map((e) => e._id) };
  res.json(events.map((e) => eventService.toPublic(e, user)));
}

export async function deleteComment(req, res) {
  await commentService.remove(req.validated.params.id, req.user);
  res.status(204).end();
}
