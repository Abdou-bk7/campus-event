// Schémas de validation des entrées (Zod).
import { z } from 'zod';
import mongoose from 'mongoose';
import { CATEGORIES } from '../models/Event.js';

export const objectId = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), { message: 'Identifiant invalide' });

export const idParams = z.object({ id: objectId });

// ---------- Auth / profil ----------
export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères').max(60),
  email: z.string().trim().toLowerCase().email('Email invalide'),
  password: z.string().min(8, 'Le mot de passe doit contenir au moins 8 caractères').max(100),
  field: z.string().trim().max(60).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Email invalide'),
  password: z.string().min(1, 'Mot de passe requis'),
});

export const profileSchema = z
  .object({
    name: z.string().trim().min(2).max(60).optional(),
    field: z.string().trim().max(60).optional(),
    currentPassword: z.string().optional(),
    newPassword: z.string().min(8, 'Le nouveau mot de passe doit contenir au moins 8 caractères').max(100).optional(),
  })
  .refine((d) => !d.newPassword || d.currentPassword, {
    message: 'Le mot de passe actuel est requis pour en définir un nouveau',
    path: ['currentPassword'],
  });

// ---------- Événements ----------
const futureDate = z.coerce
  .date({ invalid_type_error: 'Date invalide' })
  .refine((d) => d.getTime() > Date.now(), { message: 'La date doit être dans le futur' });

export const createEventSchema = z.object({
  title: z.string().trim().min(3, 'Le titre doit contenir au moins 3 caractères').max(100, 'Le titre ne doit pas dépasser 100 caractères'),
  description: z.string().trim().min(1, 'La description est requise'),
  club: z.string().trim().min(1, 'Le club est requis'),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: `Catégorie invalide (${CATEGORIES.join(', ')})` }) }),
  date: futureDate,
  location: z.string().trim().min(1, 'Le lieu est requis'),
  capacity: z.coerce.number().int('La capacité doit être un entier').min(1, 'La capacité doit être au moins 1'),
});

// En modification, tous les champs sont optionnels ; on peut aussi annuler l'événement.
export const updateEventSchema = createEventSchema
  .partial()
  .extend({ status: z.enum(['published', 'cancelled']).optional() })
  .refine((d) => Object.keys(d).length > 0, { message: 'Aucun champ à modifier' });

export const listEventsQuery = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional().or(z.literal('').transform(() => undefined)),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(9),
});

// ---------- Commentaires ----------
export const commentSchema = z.object({
  text: z.string().trim().min(1, 'Le commentaire est vide').max(500, 'Le commentaire ne doit pas dépasser 500 caractères'),
});
