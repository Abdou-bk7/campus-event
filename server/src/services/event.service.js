import fs from 'node:fs/promises';
import path from 'node:path';
import { Event } from '../models/Event.js';
import { UPLOAD_DIR } from '../middlewares/upload.js';
import { Comment } from '../models/Comment.js';
import { User } from '../models/User.js';
import { notFound, forbidden, unprocessable } from '../utils/HttpError.js';

// Données publiques de l'organisateur : seulement son nom (pas d'email exposé aux visiteurs)
const ORGANIZER_FIELDS = 'name';

// Échappe les caractères spéciaux pour utiliser le mot-clé dans une RegExp sans risque
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Représentation publique : on ne divulgue pas la liste des participants,
// seulement leur nombre et, si l'utilisateur est connecté, s'il est inscrit / en favori.
export function toPublic(event, user) {
  const json = event.toJSON();
  const participantIds = (event.participants || []).map((p) => (p._id ?? p).toString());
  delete json.participants;
  delete json.__v;
  json.participantsCount = participantIds.length;
  json.remainingSeats = Math.max(event.capacity - participantIds.length, 0);
  if (user) {
    json.isRegistered = participantIds.includes(user._id.toString());
    json.isFavorite = (user.favorites || []).some((f) => f.toString() === event._id.toString());
    json.canEdit = canManage(event, user);
  }
  return json;
}

// Organisateur de l'événement ou administrateur
export function canManage(event, user) {
  if (!user) return false;
  const organizerId = (event.organizer?._id ?? event.organizer).toString();
  return user.role === 'admin' || organizerId === user._id.toString();
}

// F3 + F4 + F10 : liste des événements à venir, recherche, filtre, pagination (côté API)
export async function listUpcoming({ q, category, page, limit }) {
  const filter = { date: { $gte: new Date() }, status: 'published' };
  if (q) filter.title = { $regex: escapeRegex(q), $options: 'i' }; // recherche insensible à la casse
  if (category) filter.category = category;

  const [items, total] = await Promise.all([
    Event.find(filter)
      .sort({ date: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('organizer', ORGANIZER_FIELDS),
    Event.countDocuments(filter),
  ]);

  return {
    items: items.map((e) => toPublic(e)),
    page,
    limit,
    total,
    totalPages: Math.max(Math.ceil(total / limit), 1),
  };
}

export async function getById(id) {
  const event = await Event.findById(id).populate('organizer', ORGANIZER_FIELDS);
  if (!event) throw notFound('Événement introuvable');
  return event;
}

// Charge l'événement et vérifie le droit de le gérer (contrôle côté serveur -> 403)
export async function getManageable(id, user) {
  const event = await getById(id);
  if (!canManage(event, user)) {
    throw forbidden("Seul l'organisateur (ou un administrateur) peut gérer cet événement");
  }
  return event;
}

export async function create(data, user) {
  const event = await Event.create({ ...data, organizer: user._id, participants: [] });
  return event.populate('organizer', ORGANIZER_FIELDS);
}

export async function update(id, data, user) {
  await getManageable(id, user); // 404 / 403

  // Règle : la capacité ne peut pas descendre sous le nombre d'inscrits.
  // La condition est intégrée à la mise à jour (atomique) pour éviter une course
  // avec une inscription simultanée.
  const filter = { _id: id };
  if (data.capacity !== undefined) {
    filter.$expr = { $lte: [{ $size: '$participants' }, data.capacity] };
  }
  const updated = await Event.findOneAndUpdate(filter, { $set: data }, { new: true, runValidators: true })
    .populate('organizer', ORGANIZER_FIELDS);

  if (!updated) {
    const current = await Event.findById(id);
    throw unprocessable(
      `La capacité ne peut pas être inférieure au nombre d'inscrits (${current?.participants.length ?? 0})`
    );
  }
  return updated;
}

export async function remove(id, user) {
  const event = await getManageable(id, user);
  await Promise.all([
    event.deleteOne(),
    event.image ? removeUpload(event.image) : null,
    Comment.deleteMany({ event: event._id }),
    User.updateMany({ favorites: event._id }, { $pull: { favorites: event._id } }),
  ]);
}

// L'événement a déjà été chargé et autorisé par le middleware canManageEvent
export async function setImage(event, filename) {
  const previous = event.image;
  event.image = `/uploads/${filename}`;
  await event.save();
  if (previous) await removeUpload(previous); // on supprime l'ancienne affiche du disque
  return event;
}

export async function removeUpload(publicPath) {
  await fs.unlink(path.join(UPLOAD_DIR, path.basename(publicPath))).catch(() => {});
}

// F9 : événements que j'ai publiés, avec la liste des inscrits (nom, email)
export async function listMine(user) {
  const events = await Event.find({ organizer: user._id })
    .sort({ date: 1 })
    .populate('participants', 'name email field');
  return events.map((e) => {
    const json = e.toJSON();
    delete json.__v;
    return json;
  });
}

// F16 : export CSV des inscrits
export async function participantsCsv(id, user) {
  const event = await getManageable(id, user);
  await event.populate('participants', 'name email field');
  // Une cellule commençant par = + - @ (ou tabulation / retour chariot) serait interprétée
  // comme une formule par Excel : on la préfixe d'une apostrophe (injection CSV).
  const esc = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lines = [['Nom', 'Email', 'Filière'].map(esc).join(',')];
  for (const p of event.participants) lines.push([p.name, p.email, p.field].map(esc).join(','));
  return { filename: `inscrits-${event._id}.csv`, csv: '\uFEFF' + lines.join('\r\n') };
}
