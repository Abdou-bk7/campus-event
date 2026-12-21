# CampusEvents : plateforme des événements des clubs étudiants

Mini-projet du module **Technologies Web Avancées**, Master Génie Logiciel MPGL2, Polytech, S1 2026/2027.

Les étudiants consultent les événements des clubs et s'y inscrivent. Les organisateurs publient leurs événements et suivent les inscrits.

| | |
|---|---|
| **Frontend** | React 19 (Vite), React Router 7, Context API, `fetch` |
| **Backend** | Node.js, Express 5, MongoDB (Mongoose 8), JWT, bcrypt, Zod, Multer |
| **Tests** | Jest + Supertest (31 tests API), Playwright (17 tests fonctionnels E2E), collection Postman (35 assertions) |
| **Réalisé par** | Abderrahmen Benkhaled (monôme), MPGL2 |

---

## 1. Architecture

```
┌────────────────────────┐   HTTP + JSON     ┌──────────────────────────────────────────┐    Mongoose    ┌───────────┐
│  client/ (React, Vite) │ ───────────────►  │  server/ (Express)                       │ ─────────────► │  MongoDB  │
│  pages → composants    │  Authorization:   │  routes → middlewares → contrôleurs      │                │  users    │
│  AuthContext           │  Bearer <JWT>     │        (auth, validation Zod)            │                │  events   │
│  api/client.js (fetch) │ ◄───────────────  │  → services (logique métier) → modèles   │ ◄───────────── │  comments │
└────────────────────────┘   codes HTTP      │  middleware d'erreurs centralisé         │                └───────────┘
        :5173                                └──────────────────────────────────────────┘
                                                         :5000/api
```

En développement, Vite redirige `/api` et `/uploads` vers `http://localhost:5000` (proxy). Le navigateur ne voit donc qu'une seule origine.

### Organisation des dossiers

```
campus-events/
├── server/
│   ├── src/
│   │   ├── config/        env.js (lecture du .env), db.js (connexion MongoDB)
│   │   ├── models/        User.js, Event.js, Comment.js (schémas Mongoose)
│   │   ├── validators/    schemas.js (schémas Zod des entrées)
│   │   ├── middlewares/   auth.js (JWT), validate.js, error.js, upload.js (Multer)
│   │   ├── services/      logique métier : auth, event, registration, comment, favorite
│   │   ├── controllers/   lisent la requête, appellent le service, renvoient la réponse
│   │   ├── routes/        auth, events, me, comments
│   │   ├── utils/         HttpError.js (erreurs avec code HTTP)
│   │   ├── app.js         assemblage Express (exporté pour les tests)
│   │   ├── server.js      point d'entrée
│   │   └── seed.js        données de démonstration
│   ├── tests/api.test.js
│   └── .env.example
├── client/
│   └── src/
│       ├── api/client.js            client HTTP unique
│       ├── context/AuthContext.jsx  session (jeton, utilisateur)
│       ├── components/              EventCard, EventForm, Navbar, ProtectedRoute, Pagination, Comments…
│       └── pages/                   EventsList, EventDetail, Login, Register, NewEvent, EditEvent,
│                                    MyRegistrations, MyEvents, Favorites, Profile, NotFound
├── docs/   CampusEvents.postman_collection.json, screenshots/
└── docker-compose.yml
```

**Chemin d'une requête**, par exemple `POST /api/events/:id/registrations` :
`event.routes.js` → `requireAuth` (vérifie le JWT et charge `req.user`) → `validate` (l'id est-il un ObjectId ?) → `event.controller.register` → `registration.service.register` (mise à jour atomique) → réponse `201`. Si un service lance une `HttpError`, le **middleware d'erreurs** la transforme en `{ message, details? }` avec le bon code HTTP. Express 5 transmet automatiquement les erreurs des fonctions `async` à ce middleware.

---

## 2. Modèle de données

```js
// users
{ name, email (unique, minuscules), password (haché bcrypt, select: false),
  role: "student" | "admin", field (filière), favorites: [ObjectId → events], createdAt }

// events
{ title (3 à 100 car.), description, club, category: "sport" | "culture" | "sciences" | "autre",
  date (future), location, capacity (≥ 1), organizer: ObjectId → users,
  participants: [ObjectId → users], status: "published" | "cancelled", image, createdAt, updatedAt }
  // champs calculés renvoyés par l'API : participantsCount, remainingSeats

// comments
{ event: ObjectId → events, author: ObjectId → users, text (≤ 500 car.), createdAt }
```

Comme le demande le sujet, les inscriptions sont un tableau de références (`participants`) dans l'événement. Le mot de passe n'est jamais renvoyé : il a `select: false` et `toJSON` le retire. La liste publique ne renvoie pas `participants`, seulement le nombre d'inscrits. Les noms et emails des inscrits ne sont visibles que par l'organisateur (`/api/me/events`).

### La règle des places

```js
Event.findOneAndUpdate(
  { _id, status: 'published', date: { $gt: now },
    participants: { $ne: userId },                              // pas déjà inscrit
    $expr: { $lt: [{ $size: '$participants' }, '$capacity'] } }, // il reste une place
  { $addToSet: { participants: userId } },
  { new: true })
```

MongoDB vérifie les conditions et modifie le document **en une seule opération atomique**. Si deux étudiants cliquent en même temps sur la dernière place, une seule des deux requêtes trouve le document. L'autre reçoit `null`, et le service répond `409` avec la raison exacte : complet, déjà inscrit, passé ou annulé. Le test « concurrence » envoie 6 inscriptions simultanées pour 1 place restante et vérifie qu'il y a exactement une réponse 201 et cinq réponses 409.

Selon le même principe, la modification de la capacité ajoute la condition `$size(participants) ≤ nouvelle capacité` à la mise à jour. La capacité ne peut donc jamais passer sous le nombre d'inscrits (`422`).

---

## 3. Routes de l'API

| Méthode | Route | Accès | Réponses |
|---|---|---|---|
| POST | `/api/auth/register` | Public | 201, 409 email existant, 422 invalide |
| POST | `/api/auth/login` | Public | 200 `{ token, user }`, 401 identifiants faux |
| GET | `/api/auth/me` | Connecté | 200, 401 |
| GET | `/api/events?q=&category=&page=&limit=` | Public | 200 `{ items, page, limit, total, totalPages }`, 400 |
| GET | `/api/events/:id` | Public | 200 (+ `isRegistered`, `isFavorite`, `canEdit` si connecté), 400, 404 |
| POST | `/api/events` | Connecté | 201, 401, 422 |
| PUT | `/api/events/:id` | Organisateur / admin | 200, 403, 404, 422 (et `status: "cancelled"` pour annuler) |
| DELETE | `/api/events/:id` | Organisateur / admin | 204, 403, 404 |
| POST | `/api/events/:id/registrations` | Connecté | 201, 404, 409 complet / déjà inscrit / passé / annulé |
| DELETE | `/api/events/:id/registrations` | Connecté | 204, 404, 409 non inscrit |
| GET | `/api/me/registrations` | Connecté | 200 |
| GET | `/api/me/events` | Connecté | 200, avec les inscrits (nom, email, filière) |
| PUT | `/api/me/profile` | Connecté | 200, 422 (mot de passe actuel faux) |
| GET | `/api/events/:id/comments` | Public | 200, 404 |
| POST | `/api/events/:id/comments` | Connecté | 201, 422 (> 500 car.) |
| DELETE | `/api/comments/:id` | Auteur / admin | 204, 403, 404 |
| POST / DELETE | `/api/events/:id/favorite` | Connecté | 204 |
| GET | `/api/me/favorites` | Connecté | 200 |
| POST | `/api/events/:id/image` | Organisateur / admin | 200, 400 (format, taille > 2 Mo), 403 |
| GET | `/api/events/:id/registrations.csv` | Organisateur / admin | 200 `text/csv`, 403 |

Toutes les erreurs ont la forme `{ "message": "...", "details": [{ "field", "message" }] }`. Le champ `details` n'apparaît que pour les erreurs de validation.

---

## 4. Installation et lancement

Prérequis : Node.js 20 ou plus récent, et MongoDB lancé en local (ou MongoDB Atlas).

```bash
# 1. Backend
cd server
npm install
cp .env.example .env          # puis remplacer JWT_SECRET par une longue chaîne aléatoire
npm run seed                  # 4 utilisateurs, 12 événements, inscriptions et commentaires
npm run dev                   # API sur http://localhost:5000/api

# 2. Frontend (dans un autre terminal)
cd client
npm install
npm run dev                   # http://localhost:5173
```

**Sans installer MongoDB** : dans `server/`, `npm run dev:memory` démarre un MongoDB temporaire (paquet `mongodb-memory-server`), charge le seed et lance l'API. Les données sont réinitialisées à chaque lancement. L'adresse à coller dans MongoDB Compass est affichée au démarrage (ligne « MongoDB Compass »).

**Avec Docker** (bonus) : `docker compose up --build`, puis `docker compose exec api npm run seed`. L'application est alors sur http://localhost:8080.

**Tests automatisés de l'API** : `cd server && npm test`. Une base MongoDB en mémoire est créée automatiquement.

**Tests fonctionnels de bout en bout (Playwright, 17 scénarios, F1 à F16)** : `cd e2e && npm install`, puis :
- `npm test` : exécution rapide, navigateur invisible ;
- `npm run test:demo` : Chrome visible et ralenti, pour voir l'application utilisée de bout en bout ;
- `npm run report` : rapport HTML avec une capture d'écran de chaque scénario.

L'API et le frontend sont démarrés automatiquement s'ils ne tournent pas déjà. Le scénario : un visiteur cherche et filtre ; Alice crée son compte et publie un événement d'une place avec affiche ; Bob prend la place ; Chloé est refusée (409) ; Bob reçoit un 403 sur l'événement d'Alice ; Alice voit ses inscrits et exporte le CSV ; commentaires, favoris, profil ; l'admin modifie l'événement ; Alice le supprime.

**Postman** : importer `docs/CampusEvents.postman_collection.json` et l'exécuter dans l'ordre avec le Runner. La requête de login enregistre le jeton dans `{{token}}`.

### Variables d'environnement (`server/.env`)

| Variable | Rôle | Exemple |
|---|---|---|
| `PORT` | port de l'API | `5000` |
| `MONGO_URI` | connexion MongoDB | `mongodb://127.0.0.1:27017/campus_events` |
| `JWT_SECRET` | secret de signature des jetons (**jamais commité**) | chaîne aléatoire longue |
| `JWT_EXPIRES_IN` | durée de validité du jeton | `2h` |
| `CLIENT_URL` | seule origine autorisée par CORS | `http://localhost:5173` |

### Comptes de démonstration (créés par `npm run seed`)

| Rôle | Email | Mot de passe |
|---|---|---|
| Administrateur | `admin@campus.tn` | `Admin12345` |
| Étudiante (organise 4 événements) | `sarra@campus.tn` | `Password123` |
| Étudiant | `youssef@campus.tn` | `Password123` |
| Étudiant | `amine@campus.tn` | `Password123` |

L'atelier Arduino a 1 place libre sur 3, ce qui sert à montrer la dernière place. Le tournoi de basket est complet (2/2), pour la démonstration du refus 409.

---

## 5. Fonctionnalités réalisées

| N° | Fonctionnalité | Statut |
|---|---|---|
| F1 | Inscription / connexion / déconnexion (bcrypt, JWT) | ✅ |
| F2 | Session conservée au rechargement, pages protégées, retour à la connexion à l'expiration du jeton | ✅ |
| F3 | Liste des événements à venir triés par date | ✅ |
| F4 | Recherche par mot-clé et filtre par catégorie, côté API | ✅ |
| F5 | Détail, organisateur, inscrits sur la capacité | ✅ |
| F6 | Publication avec validation côté API | ✅ |
| F7 | Modification / suppression, 403 pour les autres utilisateurs, annulation | ✅ |
| F8 | Inscription / désinscription, règle des places atomique, « Mes inscriptions » | ✅ |
| F9 | Mes événements organisés, avec les inscrits | ✅ |
| F10 | Pagination côté API et dans l'interface | ✅ |
| F11 | Commentaires (collection `comments`) | ✅ |
| F12 | Profil (nom, filière, mot de passe) | ✅ |
| F13 | Rôle administrateur | ✅ |
| F14 | Favoris | ✅ bonus |
| F15 | Affiche de l'événement (Multer) | ✅ bonus |
| F16 | Export CSV des inscrits | ✅ bonus |
| F17 | `docker compose up`, tests automatisés de l'API et tests fonctionnels E2E (Playwright) | ✅ bonus |

**Sécurité.** Les mots de passe sont hachés avec bcrypt (10 tours) et ne sont jamais renvoyés. Le secret JWT est dans `.env`. Les droits sont vérifiés **côté serveur** dans les services : appeler `PUT /api/events/:id` depuis Postman avec le jeton d'un autre utilisateur renvoie 403. CORS n'accepte que `CLIENT_URL`. Le mot-clé de recherche est échappé avant de construire la RegExp MongoDB.

**Frontend.** Les composants réutilisables sont `EventCard` et `EventForm` (le même formulaire sert à créer et à modifier). `AuthContext` gère la session. Toutes les requêtes passent par un client HTTP unique, `api/client.js`, qui ajoute le jeton et convertit les erreurs. Chaque page affiche un état de chargement, d'erreur et de liste vide. Les erreurs 422 de l'API s'affichent sous les champs concernés.

---

## 6. Captures d'écran

| Liste des événements | Recherche et filtre |
|---|---|
| ![Liste](docs/screenshots/01-liste.jpg) | ![Recherche](docs/screenshots/02-recherche-filtre.jpg) |
| **Détail et inscription (dernière place)** | **Erreurs de validation (422)** |
| ![Détail](docs/screenshots/03-detail-inscription.jpg) | ![Formulaire](docs/screenshots/04-formulaire-erreurs-422.jpg) |
| **Mes événements organisés** | |
| ![Mes événements](docs/screenshots/05-mes-evenements.jpg) | |

---

## 7. Répartition du travail

Projet réalisé en **monôme** par **Abderrahmen Benkhaled** (MPGL2) : conception, API backend, interface React, tests, documentation et collection Postman.
