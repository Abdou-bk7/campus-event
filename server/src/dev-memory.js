// npm run dev:memory : lance l'API SANS installer MongoDB.
// Démarre un vrai serveur MongoDB temporaire (paquet mongodb-memory-server, déjà utilisé
// par les tests), charge les données de démonstration, puis lance l'API.
// Les données sont perdues à l'arrêt : idéal pour une démonstration, chaque lancement repart du seed.
import { MongoMemoryServer } from 'mongodb-memory-server';

const mongo = await MongoMemoryServer.create();
// Doit être défini AVANT d'importer config/env.js (dotenv ne remplace pas une variable existante)
process.env.MONGO_URI = mongo.getUri('campus_events');

const { env } = await import('./config/env.js');
const { connectDB } = await import('./config/db.js');
const { seed } = await import('./seed.js');
const { createApp } = await import('./app.js');

await connectDB(env.mongoUri);
const result = await seed();
console.log(`MongoDB en mémoire prêt — seed : ${result.users} utilisateurs, ${result.events} événements.`);
console.log('Comptes : admin@campus.tn / Admin12345 — sarra@, youssef@, amine@campus.tn / Password123');

createApp().listen(env.port, () => {
  console.log(`API CampusEvents : http://localhost:${env.port}/api`);
  // Le port de MongoDB change à chaque lancement : on affiche l'adresse à coller dans Compass
  console.log(`MongoDB Compass  : ${mongo.getUri()}  (base « campus_events »)`);
});

// Arrêt propre (Ctrl+C) : on stoppe aussi le serveur MongoDB temporaire
const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
