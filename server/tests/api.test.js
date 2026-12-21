// Tests automatisés de l'API (bonus F17) : Jest + Supertest + MongoDB en mémoire
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

let mongo, app, seed;
let tokens = {};

const login = async (email, password = 'Password123') => {
  const res = await request(app).post('/api/auth/login').send({ email, password });
  return res.body.token;
};
const auth = (t) => ({ Authorization: `Bearer ${t}` });
const future = (days = 5) => new Date(Date.now() + days * 86400000).toISOString();

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.NODE_ENV = 'test';
  process.env.MONGO_URI = mongo.getUri();
  process.env.JWT_SECRET = 'test_secret';
  ({ createApp: app } = await import('../src/app.js'));
  app = app();
  ({ seed } = await import('../src/seed.js'));
  await mongoose.connect(mongo.getUri());
});

beforeEach(async () => {
  await seed();
  tokens = {
    admin: await login('admin@campus.tn', 'Admin12345'),
    sarra: await login('sarra@campus.tn'),
    youssef: await login('youssef@campus.tn'),
    amine: await login('amine@campus.tn'),
  };
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

const findEvent = async (q) => {
  const res = await request(app).get('/api/events').query({ q, limit: 50 });
  return res.body.items[0];
};

describe('F1 · Auth', () => {
  test('register 201, mot de passe jamais renvoyé', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Nouveau', email: 'new@campus.tn', password: 'abcdefgh' });
    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('new@campus.tn');
    expect(res.body.user.password).toBeUndefined();
  });
  test('register 409 si email existe', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Sarra', email: 'sarra@campus.tn', password: 'abcdefgh' });
    expect(res.status).toBe(409);
  });
  test('register 422 si mot de passe < 8', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'X Y', email: 'x@campus.tn', password: 'short' });
    expect(res.status).toBe(422);
  });
  test('login 401 si identifiants faux', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'sarra@campus.tn', password: 'mauvais123' });
    expect(res.status).toBe(401);
  });
  test('me 200 avec jeton, 401 sans', async () => {
    expect((await request(app).get('/api/auth/me').set(auth(tokens.sarra))).body.user.email).toBe('sarra@campus.tn');
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth('abc'))).status).toBe(401);
  });
});

describe('F3/F4/F10 · Liste', () => {
  test('événements à venir triés par date, paginés', async () => {
    const res = await request(app).get('/api/events').query({ limit: 5, page: 1 });
    expect(res.status).toBe(200);
    expect(res.body.items).toHaveLength(5);
    expect(res.body.total).toBe(12);
    expect(res.body.totalPages).toBe(3);
    const dates = res.body.items.map((e) => new Date(e.date).getTime());
    expect([...dates].sort((a, b) => a - b)).toEqual(dates);
    expect(res.body.items[0]).toHaveProperty('remainingSeats');
    expect(res.body.items[0].participants).toBeUndefined();
  });
  test('recherche par mot-clé (insensible à la casse) et catégorie', async () => {
    const res = await request(app).get('/api/events').query({ q: 'TOURNOI', category: 'sport' });
    expect(res.body.items.map((e) => e.title).sort()).toEqual(
      ['Tournoi de basket 3×3', 'Tournoi de football inter-classes']
    );
  });
  test('catégorie invalide -> 400', async () => {
    expect((await request(app).get('/api/events').query({ category: 'xyz' })).status).toBe(400);
  });
});

describe('F5 · Détail', () => {
  test('200 / 404 / 400', async () => {
    const ev = await findEvent('Hackathon');
    const res = await request(app).get(`/api/events/${ev._id}`);
    expect(res.status).toBe(200);
    expect(res.body.organizer.name).toBe('Amine Gharbi');
    expect(res.body.participantsCount).toBe(2);
    expect((await request(app).get(`/api/events/${new mongoose.Types.ObjectId()}`)).status).toBe(404);
    expect((await request(app).get('/api/events/pas-un-id')).status).toBe(400);
  });
  test('isRegistered si connecté', async () => {
    const ev = await findEvent('Hackathon');
    const res = await request(app).get(`/api/events/${ev._id}`).set(auth(tokens.sarra));
    expect(res.body.isRegistered).toBe(true);
  });
});

describe('F6 · Publication', () => {
  const valid = { title: 'Nouvel event', description: 'Desc', club: 'Club', category: 'autre', location: 'Salle', capacity: 10 };
  test('201 si valide', async () => {
    const res = await request(app).post('/api/events').set(auth(tokens.sarra)).send({ ...valid, date: future() });
    expect(res.status).toBe(201);
    expect(res.body.organizer.name).toBe('Sarra Ben Ali');
    expect(res.body.organizer.email).toBeUndefined();
  });
  test('401 sans jeton', async () => {
    expect((await request(app).post('/api/events').send({ ...valid, date: future() })).status).toBe(401);
  });
  test('422 date passée / capacité 0 / titre trop court', async () => {
    const s = (b) => request(app).post('/api/events').set(auth(tokens.sarra)).send(b);
    expect((await s({ ...valid, date: future(-1) })).status).toBe(422);
    expect((await s({ ...valid, date: future(), capacity: 0 })).status).toBe(422);
    expect((await s({ ...valid, date: future(), title: 'ab' })).status).toBe(422);
  });
});

describe('F7/F13 · Modification / Suppression', () => {
  test('organisateur modifie (200), autre utilisateur 403, admin 200', async () => {
    const ev = await findEvent('Hackathon'); // organisé par Amine
    const put = (t, body) => request(app).put(`/api/events/${ev._id}`).set(auth(t)).send(body);
    expect((await put(tokens.amine, { location: 'Amphi C' })).body.location).toBe('Amphi C');
    expect((await put(tokens.sarra, { location: 'Pirate' })).status).toBe(403);
    expect((await put(tokens.admin, { location: 'Amphi D' })).status).toBe(200);
  });
  test('capacité < inscrits -> 422', async () => {
    const ev = await findEvent('Hackathon'); // 2 inscrits
    const res = await request(app).put(`/api/events/${ev._id}`).set(auth(tokens.amine)).send({ capacity: 1 });
    expect(res.status).toBe(422);
  });
  test('suppression : 403 pour un autre, 204 pour l\'organisateur', async () => {
    const ev = await findEvent('Hackathon');
    expect((await request(app).delete(`/api/events/${ev._id}`).set(auth(tokens.sarra))).status).toBe(403);
    expect((await request(app).delete(`/api/events/${ev._id}`).set(auth(tokens.amine))).status).toBe(204);
    expect((await request(app).get(`/api/events/${ev._id}`)).status).toBe(404);
  });
});

describe('F8 · Inscriptions et règle des places', () => {
  test('inscription 201 puis 409 si déjà inscrit, désinscription 204', async () => {
    const ev = await findEvent('Hackathon');
    const url = `/api/events/${ev._id}/registrations`;
    expect((await request(app).post(url).set(auth(tokens.amine))).status).toBe(201);
    expect((await request(app).post(url).set(auth(tokens.amine))).status).toBe(409);
    expect((await request(app).delete(url).set(auth(tokens.amine))).status).toBe(204);
    expect((await request(app).delete(url).set(auth(tokens.amine))).status).toBe(409);
  });
  test('409 si complet', async () => {
    const ev = await findEvent('Tournoi de basket'); // 2/2
    const res = await request(app).post(`/api/events/${ev._id}/registrations`).set(auth(tokens.sarra));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/complet/);
  });
  test('409 si passé', async () => {
    const ev = await findEvent('Hackathon');
    await mongoose.connection.collection('events').updateOne({ _id: new mongoose.Types.ObjectId(ev._id) }, { $set: { date: new Date(Date.now() - 3600000) } });
    const res = await request(app).post(`/api/events/${ev._id}/registrations`).set(auth(tokens.amine));
    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/passé/);
  });
  test('concurrence : la dernière place n\'est attribuée qu\'une fois', async () => {
    const ev = await findEvent('Atelier Arduino'); // 2/3 -> 1 place restante
    const url = `/api/events/${ev._id}/registrations`;
    const others = await Promise.all(
      ['c1', 'c2', 'c3', 'c4', 'c5'].map(async (n) => {
        await request(app).post('/api/auth/register').send({ name: n + 'xx', email: `${n}@campus.tn`, password: 'Password123' });
        return login(`${n}@campus.tn`);
      })
    );
    const results = await Promise.all([tokens.sarra, ...others].map((t) => request(app).post(url).set(auth(t))));
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 201)).toHaveLength(1);
    expect(statuses.filter((s) => s === 409)).toHaveLength(5);
    const after = await request(app).get(`/api/events/${ev._id}`);
    expect(after.body.participantsCount).toBe(3);
  });
  test('GET /api/me/registrations', async () => {
    const res = await request(app).get('/api/me/registrations').set(auth(tokens.youssef));
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(3);
  });
});

describe('F9 · Mes événements', () => {
  test('liste avec inscrits (nom, email)', async () => {
    const res = await request(app).get('/api/me/events').set(auth(tokens.amine));
    const hack = res.body.find((e) => e.title === 'Hackathon 24 h');
    expect(hack.participants.map((p) => p.email).sort()).toEqual(['sarra@campus.tn', 'youssef@campus.tn']);
    expect(hack.participants[0].password).toBeUndefined();
  });
});

describe('F11 · Commentaires', () => {
  test('ajout, lecture, suppression par l\'auteur uniquement', async () => {
    const ev = await findEvent('Hackathon');
    const created = await request(app).post(`/api/events/${ev._id}/comments`).set(auth(tokens.youssef)).send({ text: 'Super !' });
    expect(created.status).toBe(201);
    const list = await request(app).get(`/api/events/${ev._id}/comments`);
    expect(list.body).toHaveLength(3);
    expect((await request(app).delete(`/api/comments/${created.body._id}`).set(auth(tokens.sarra))).status).toBe(403);
    expect((await request(app).delete(`/api/comments/${created.body._id}`).set(auth(tokens.youssef))).status).toBe(204);
  });
  test('422 si > 500 caractères', async () => {
    const ev = await findEvent('Hackathon');
    const res = await request(app).post(`/api/events/${ev._id}/comments`).set(auth(tokens.youssef)).send({ text: 'a'.repeat(501) });
    expect(res.status).toBe(422);
  });
});

describe('F12 · Profil', () => {
  test('modification du nom et du mot de passe', async () => {
    const res = await request(app).put('/api/me/profile').set(auth(tokens.sarra))
      .send({ name: 'Sarra B.', currentPassword: 'Password123', newPassword: 'NewPass123' });
    expect(res.status).toBe(200);
    expect(res.body.user.name).toBe('Sarra B.');
    expect(await login('sarra@campus.tn', 'NewPass123')).toBeTruthy();
  });
  test('422 si mot de passe actuel faux', async () => {
    const res = await request(app).put('/api/me/profile').set(auth(tokens.sarra))
      .send({ currentPassword: 'faux12345', newPassword: 'NewPass123' });
    expect(res.status).toBe(422);
  });
});

describe('Bonus · favoris et CSV', () => {
  test('favoris', async () => {
    const ev = await findEvent('Hackathon');
    expect((await request(app).post(`/api/events/${ev._id}/favorite`).set(auth(tokens.sarra))).status).toBe(204);
    const fav = await request(app).get('/api/me/favorites').set(auth(tokens.sarra));
    expect(fav.body.map((e) => e.title)).toEqual(['Hackathon 24 h']);
    expect(fav.body[0].isFavorite).toBe(true);
  });
  test('CSV des inscrits (organisateur) / 403 sinon', async () => {
    const ev = await findEvent('Hackathon');
    const res = await request(app).get(`/api/events/${ev._id}/registrations.csv`).set(auth(tokens.amine));
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text).toContain('sarra@campus.tn');
    expect((await request(app).get(`/api/events/${ev._id}/registrations.csv`).set(auth(tokens.sarra))).status).toBe(403);
  });
});

describe('Sécurité', () => {
  test('changer de mot de passe invalide les anciens jetons, la session courante reçoit un nouveau jeton', async () => {
    const old = tokens.sarra;
    const res = await request(app).put('/api/me/profile').set(auth(old))
      .send({ currentPassword: 'Password123', newPassword: 'NewPass123' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect((await request(app).get('/api/auth/me').set(auth(old))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(auth(res.body.token))).status).toBe(200);
  });

  test('affiche : 403 avant tout écriture de fichier, 200 pour l\'organisateur', async () => {
    const fs = await import('node:fs');
    const { UPLOAD_DIR } = await import('../src/middlewares/upload.js');
    const before = fs.readdirSync(UPLOAD_DIR).length;
    const ev = await findEvent('Hackathon'); // organisé par Amine
    const png = Buffer.from('89504e470d0a1a0a', 'hex');
    const denied = await request(app).post(`/api/events/${ev._id}/image`).set(auth(tokens.sarra)).attach('image', png, 'a.png');
    expect(denied.status).toBe(403);
    expect(fs.readdirSync(UPLOAD_DIR).length).toBe(before);
    const ok = await request(app).post(`/api/events/${ev._id}/image`).set(auth(tokens.amine)).attach('image', png, 'evil.html.png');
    expect(ok.status).toBe(200);
    expect(ok.body.image).toMatch(/\.png$/);
    await request(app).delete(`/api/events/${ev._id}`).set(auth(tokens.amine)); // nettoie l'affiche
    expect(fs.readdirSync(UPLOAD_DIR).length).toBe(before);
  });

  test('CSV : les formules sont neutralisées', async () => {
    await request(app).post('/api/auth/register').send({ name: '=HYPERLINK("x")', email: 'f@campus.tn', password: 'Password123' });
    const t = await login('f@campus.tn');
    const ev = await findEvent('Hackathon');
    await request(app).post(`/api/events/${ev._id}/registrations`).set(auth(t));
    const csv = await request(app).get(`/api/events/${ev._id}/registrations.csv`).set(auth(tokens.amine));
    expect(csv.text).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
