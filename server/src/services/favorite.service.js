// Bonus F14 : favoris (tableau de références dans l'utilisateur)
import { User } from '../models/User.js';
import { Event } from '../models/Event.js';
import { notFound } from '../utils/HttpError.js';

export async function add(eventId, user) {
  if (!(await Event.exists({ _id: eventId }))) throw notFound('Événement introuvable');
  await User.updateOne({ _id: user._id }, { $addToSet: { favorites: eventId } });
}

export async function remove(eventId, user) {
  await User.updateOne({ _id: user._id }, { $pull: { favorites: eventId } });
}

export async function list(user) {
  const { favorites } = await User.findById(user._id).populate({
    path: 'favorites',
    options: { sort: { date: 1 } },
    populate: { path: 'organizer', select: 'name' },
  });
  return favorites;
}
