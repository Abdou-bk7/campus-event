// F8 : inscription / désinscription à un événement — règle des places
import { Event } from '../models/Event.js';
import { conflict, notFound } from '../utils/HttpError.js';

export async function register(eventId, user) {
  // Mise à jour ATOMIQUE : MongoDB vérifie les conditions ET ajoute le participant
  // en une seule opération sur le document. Si deux étudiants cliquent en même temps
  // sur la dernière place, une seule des deux requêtes trouvera le document.
  const updated = await Event.findOneAndUpdate(
    {
      _id: eventId,
      status: 'published',
      date: { $gt: new Date() },                              // pas passé
      participants: { $ne: user._id },                        // pas déjà inscrit
      $expr: { $lt: [{ $size: '$participants' }, '$capacity'] }, // il reste une place
    },
    { $addToSet: { participants: user._id } },
    { new: true }
  );
  if (updated) return updated;

  // Rien n'a été modifié : on cherche la raison pour renvoyer un message clair.
  const event = await Event.findById(eventId);
  if (!event) throw notFound('Événement introuvable');
  if (event.participants.some((p) => p.equals(user._id))) throw conflict('Vous êtes déjà inscrit à cet événement');
  if (event.status === 'cancelled') throw conflict('Cet événement a été annulé');
  if (event.date <= new Date()) throw conflict('Cet événement est déjà passé');
  throw conflict('Cet événement est complet');
}

export async function unregister(eventId, user) {
  const updated = await Event.findOneAndUpdate(
    { _id: eventId, participants: user._id },
    { $pull: { participants: user._id } },
    { new: true }
  );
  if (updated) return;

  if (!(await Event.exists({ _id: eventId }))) throw notFound('Événement introuvable');
  throw conflict("Vous n'êtes pas inscrit à cet événement");
}

// Page « Mes inscriptions »
export async function listForUser(user) {
  return Event.find({ participants: user._id })
    .sort({ date: 1 })
    .populate('organizer', 'name');
}
