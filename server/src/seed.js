// npm run seed : réinitialise la base avec des données de démonstration
// (4 utilisateurs dont 1 administrateur, 12 événements, quelques inscriptions et commentaires)
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { User } from './models/User.js';
import { Event } from './models/Event.js';
import { Comment } from './models/Comment.js';
import { hashPassword } from './services/auth.service.js';

const inDays = (n, hour = 18) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  d.setHours(hour, 0, 0, 0);
  return d;
};

export async function seed() {
  await Promise.all([User.deleteMany({}), Event.deleteMany({}), Comment.deleteMany({})]);

  const password = await hashPassword('Password123');
  const [admin, sarra, youssef, amine] = await User.create([
    { name: 'Administrateur', email: 'admin@campus.tn', password: await hashPassword('Admin12345'), role: 'admin' },
    { name: 'Sarra Ben Ali', email: 'sarra@campus.tn', password, field: 'MPGL2' },
    { name: 'Youssef Trabelsi', email: 'youssef@campus.tn', password, field: 'Génie civil' },
    { name: 'Amine Gharbi', email: 'amine@campus.tn', password, field: 'MPGL1' },
  ]);

  const data = [
    ['Tournoi de football inter-classes', 'Club Sport', 'sport', 3, 'Stade de l\'école', 40, sarra, 'Matchs de 2 × 15 minutes, équipes de 7 joueurs. Inscription individuelle, les équipes seront formées sur place.'],
    ['Soirée théâtre : « Le Malade imaginaire »', 'Club Théâtre', 'culture', 5, 'Amphi A', 120, youssef, 'Représentation de la troupe du club, suivie d\'un échange avec les comédiens.'],
    ['Atelier Arduino pour débutants', 'Club Robotique', 'sciences', 7, 'Labo électronique B12', 3, sarra, 'Découverte de la carte Arduino : LED, capteurs et moteurs. Matériel fourni, places très limitées.'],
    ['Hackathon 24 h', 'Club Informatique', 'sciences', 12, 'Salle polyvalente', 60, amine, 'Concevez une application en équipe en 24 heures. Repas offerts, prix pour les trois premières équipes.'],
    ['Conférence : créer sa startup', 'Club Entrepreneuriat', 'autre', 9, 'Amphi B', 80, youssef, 'Témoignages de deux anciens élèves fondateurs, puis atelier pitch.'],
    ['Randonnée à Zaghouan', 'Club Sport', 'sport', 14, 'Départ : parking de l\'école', 25, amine, 'Randonnée de 12 km, niveau intermédiaire. Prévoir chaussures et eau.'],
    ['Ciné-club : science-fiction', 'Club Culture', 'culture', 4, 'Salle C3', 50, sarra, 'Projection suivie d\'un débat sur l\'intelligence artificielle au cinéma.'],
    ['Initiation aux échecs', 'Club Échecs', 'autre', 6, 'Foyer des étudiants', 20, youssef, 'Règles, ouvertures classiques et parties amicales encadrées.'],
    ['Olympiades de mathématiques', 'Club Sciences', 'sciences', 20, 'Salle d\'examen D1', 30, amine, 'Épreuve de 2 heures en individuel. Lots pour les meilleurs.'],
    ['Tournoi de basket 3×3', 'Club Sport', 'sport', 10, 'Gymnase', 2, sarra, 'Tournoi rapide en 3×3. Événement de démonstration presque complet.'],
    ['Exposition photo « Campus »', 'Club Photo', 'culture', 16, 'Hall principal', 200, youssef, 'Exposition des meilleurs clichés des étudiants, vote du public.'],
    ['Journée portes ouvertes des clubs', 'Bureau des étudiants', 'autre', 2, 'Cour centrale', 500, admin, 'Tous les clubs présentent leurs activités. Venez découvrir et rejoindre un club !'],
  ];

  const events = await Event.insertMany(
    data.map(([title, club, category, days, location, capacity, organizer, description]) => ({
      title, club, category, date: inDays(days), location, capacity, description, organizer: organizer._id,
    }))
  );

  // Quelques inscriptions pour la démonstration
  const byTitle = (t) => events.find((e) => e.title.startsWith(t));
  await Event.updateOne({ _id: byTitle('Atelier Arduino')._id }, { participants: [youssef._id, amine._id] }); // 2/3
  await Event.updateOne({ _id: byTitle('Tournoi de basket')._id }, { participants: [youssef._id, amine._id] }); // complet
  await Event.updateOne({ _id: byTitle('Hackathon')._id }, { participants: [sarra._id, youssef._id] });
  await Event.updateOne({ _id: byTitle('Soirée théâtre')._id }, { participants: [sarra._id] });

  await Comment.create([
    { event: byTitle('Hackathon')._id, author: sarra._id, text: 'Faut-il venir avec une équipe déjà formée ?' },
    { event: byTitle('Hackathon')._id, author: amine._id, text: 'Non, on formera les équipes sur place.' },
  ]);

  return { users: 4, events: events.length };
}

// Exécution directe : node src/seed.js
if (process.argv[1]?.endsWith('seed.js')) {
  await connectDB(env.mongoUri);
  const result = await seed();
  console.log(`Seed terminé : ${result.users} utilisateurs, ${result.events} événements.`);
  console.log('Comptes : admin@campus.tn / Admin12345 — sarra@, youssef@, amine@campus.tn / Password123');
  await mongoose.disconnect();
}
