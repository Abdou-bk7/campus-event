// F11 : commentaires (collection comments)
import { Comment } from '../models/Comment.js';
import { Event } from '../models/Event.js';
import { forbidden, notFound } from '../utils/HttpError.js';

export async function listForEvent(eventId) {
  if (!(await Event.exists({ _id: eventId }))) throw notFound('Événement introuvable');
  return Comment.find({ event: eventId }).sort({ createdAt: -1 }).populate('author', 'name');
}

export async function create(eventId, user, text) {
  if (!(await Event.exists({ _id: eventId }))) throw notFound('Événement introuvable');
  const comment = await Comment.create({ event: eventId, author: user._id, text });
  return comment.populate('author', 'name');
}

export async function remove(commentId, user) {
  const comment = await Comment.findById(commentId);
  if (!comment) throw notFound('Commentaire introuvable');
  if (!comment.author.equals(user._id) && user.role !== 'admin') {
    throw forbidden("Seul l'auteur peut supprimer ce commentaire");
  }
  await comment.deleteOne();
}
