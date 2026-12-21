// Test fonctionnel complet de CampusEvents : un scénario qui parcourt toutes les
// fonctionnalités (F1 à F16) dans un vrai navigateur, comme le ferait un utilisateur.
//
// Une seule fenêtre Chrome et une seule page pour tout le scénario :
//   - l'application est chargée UNE fois au début ;
//   - on se déplace en cliquant sur les liens et boutons de l'application (pas de rechargement) ;
//   - on change d'utilisateur avec « Déconnexion » puis « Connexion » dans le menu.
// Seule exception volontaire : un rechargement dans le test F2, qui vérifie justement
// que la session survit au rechargement de la page.
//
// Les acteurs :
//   - un visiteur non connecté
//   - Alice : nouvelle étudiante créée via le formulaire, elle publie un événement (organisatrice)
//   - Bob   : étudiant qui s'inscrit, commente, met en favori, modifie son profil
//   - Chloé : étudiante qui arrive trop tard (événement complet -> 409)
//   - l'administrateur du seed (F13)
import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' }); // chaque test continue là où le précédent s'est arrêté

const BASE = 'http://localhost:5173';
const API = 'http://localhost:5000/api';
const RUN = Date.now();
const alice = { name: 'Alice E2E', email: `alice.${RUN}@campus.tn`, password: 'Password123' };
const bob = { name: 'Bob E2E', email: `bob.${RUN}@campus.tn`, password: 'Password123' };
const chloe = { name: 'Chloe E2E', email: `chloe.${RUN}@campus.tn`, password: 'Password123' };
const admin = { email: 'admin@campus.tn', password: 'Admin12345' };
const EVENT_TITLE = `Atelier E2E ${RUN}`;
let eventId;

// Petite image PNG (1x1 pixel) pour tester le téléversement de l'affiche
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

// ---------- La page partagée par tous les tests ----------
/** @type {import('@playwright/test').Page} */
let page;

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ baseURL: BASE });
  await page.goto('/'); // le seul chargement de l'application
});

test.afterAll(async () => {
  await page.close();
});

// ---------- Aides : tout passe par l'interface ----------
const nav = (name) => page.locator('.nav-links').getByRole('link', { name, exact: true });

async function logout() {
  const button = page.getByRole('button', { name: 'Déconnexion' });
  if (await button.isVisible()) {
    await button.click();
    await expect(nav('Connexion')).toBeVisible();
  }
}

async function login({ email, password }) {
  await logout();
  await nav('Connexion').click();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
}

// Ouvre l'événement du scénario : menu « Événements », recherche, clic sur la carte
async function openEvent() {
  await nav('Événements').click();
  await page.getByLabel('Rechercher').fill(EVENT_TITLE);
  await page.getByRole('link', { name: EVENT_TITLE }).click();
  await expect(page.getByRole('heading', { name: EVENT_TITLE })).toBeVisible();
}

// Pour une adresse sans lien dans l'interface (ex. /events/:id/edit pour Bob) :
// navigation interne de React Router, comme le bouton « Précédent », sans rechargement.
async function goInApp(path) {
  await page.evaluate((p) => {
    window.history.pushState({}, '', p);
    window.dispatchEvent(new PopStateEvent('popstate'));
  }, path);
}

async function apiRegister(request, user) {
  const res = await request.post(`${API}/auth/register`, { data: user });
  expect(res.status()).toBe(201);
}

async function apiToken(request, { email, password }) {
  const res = await request.post(`${API}/auth/login`, { data: { email, password } });
  return (await res.json()).token;
}

// ====================================================================

test('F3 · F4 · F10 — un visiteur consulte, recherche, filtre et pagine les événements', async () => {
  await expect(page.getByRole('heading', { name: 'Les événements du campus' })).toBeVisible();
  await expect(page.locator('.event-card').first()).toBeVisible();
  await expect(page.locator('.event-card').first()).toContainText(/places? restantes?|Complet/);

  // F10 : pagination (9 événements par page, le seed en contient 12)
  await expect(page.locator('.event-card')).toHaveCount(9);
  await page.getByRole('button', { name: 'Suivant ›' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.event-card').first()).toBeVisible();

  // F4 : recherche par mot-clé + filtre par catégorie (traités par l'API)
  await nav('Événements').click();
  await expect(page).not.toHaveURL(/page=2/);
  await page.getByLabel('Rechercher').fill('tournoi');
  await page.getByRole('button', { name: 'Sport', exact: true }).click();
  await expect(page).toHaveURL(/q=tournoi/);
  await expect(page).toHaveURL(/category=sport/);
  await expect(page.locator('.event-card')).toHaveCount(2);
  await expect(page.getByText('Tournoi de football inter-classes')).toBeVisible();
  await expect(page.getByText('Tournoi de basket 3×3')).toBeVisible();

  // État « liste vide »
  await page.getByLabel('Rechercher').fill('zzz-introuvable');
  await expect(page.getByText('Aucun événement trouvé')).toBeVisible();
});

test('F5 · F2 — le visiteur voit le détail, doit se connecter pour s\'inscrire', async () => {
  await nav('Événements').click();
  await page.getByLabel('Rechercher').fill('hackathon');
  await page.getByRole('link', { name: 'Hackathon 24 h' }).click();
  await expect(page.getByRole('heading', { name: 'Hackathon 24 h' })).toBeVisible();
  await expect(page.getByText('Organisé par')).toBeVisible();
  await expect(page.getByText(/\/ 60 inscrits/)).toBeVisible();

  // Bouton d'inscription -> redirection vers la connexion (page protégée)
  await page.getByRole('button', { name: "Se connecter pour s'inscrire" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // Une page réservée redirige aussi vers la connexion
  await goInApp('/me/registrations');
  await expect(page).toHaveURL(/\/login$/);
});

test('F1 — Alice crée son compte (erreurs de l\'API affichées), puis se déconnecte et se reconnecte', async () => {
  await nav("S'inscrire").click();
  await page.getByLabel('Nom complet').fill(alice.name);
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel(/Mot de passe/).fill('court');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.locator('.field-error')).toContainText('au moins 8 caractères'); // 422 de l'API

  await page.getByLabel(/Mot de passe/).fill(alice.password);
  await page.getByLabel(/Filière/).fill('MPGL2');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(nav(alice.name)).toBeVisible(); // connectée

  // Email déjà utilisé -> 409
  await logout();
  await nav("S'inscrire").click();
  await page.getByLabel('Nom complet').fill('Doublon');
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel(/Mot de passe/).fill('Password123');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.locator('.alert-error')).toContainText('existe déjà');

  // Mauvais mot de passe -> 401
  await nav('Connexion').click();
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel('Mot de passe').fill('mauvais-mdp');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('.alert-error')).toContainText('incorrect');

  await login(alice);
});

test('F2 — la session survit au rechargement, et un jeton invalide renvoie à la connexion', async () => {
  // Le seul rechargement du scénario : c'est précisément ce que F2 doit vérifier
  await page.reload();
  await expect(nav(alice.name)).toBeVisible();

  // Jeton expiré / falsifié -> l'API répond 401 -> retour à la connexion avec un message
  await page.evaluate(() => localStorage.setItem('campus_token', 'jeton.falsifie.xxx'));
  await nav('Mes événements').click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Votre session a expiré')).toBeVisible();
});

test('F6 · F15 — Alice publie un événement (validation API, puis succès avec affiche)', async () => {
  await login(alice);
  await nav('Publier').click();
  await expect(page.getByRole('heading', { name: 'Publier un événement' })).toBeVisible();

  await page.getByLabel('Titre').fill(EVENT_TITLE);
  await page.getByLabel('Description').fill('Démonstration du parcours complet de l\'application.');
  await page.getByLabel('Club').fill('Club Informatique');
  await page.getByLabel('Catégorie').selectOption('sciences');
  await page.getByLabel('Date et heure').fill('2020-01-01T10:00'); // date passée
  await page.getByLabel('Capacité').fill('0');                    // capacité invalide
  await page.getByLabel('Lieu').fill('Salle B5');
  await page.getByRole('button', { name: "Publier l'événement" }).click();
  await expect(page.locator('.field-error', { hasText: 'La date doit être dans le futur' })).toBeVisible();
  await expect(page.locator('.field-error', { hasText: 'La capacité doit être au moins 1' })).toBeVisible();

  await page.getByLabel('Date et heure').fill('2027-06-15T14:00');
  await page.getByLabel('Capacité').fill('1'); // une seule place : servira à tester « complet »
  await page.getByLabel(/Affiche/).setInputFiles({ name: 'affiche.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('button', { name: "Publier l'événement" }).click();

  await expect(page.getByText('Événement publié !')).toBeVisible();
  await expect(page.getByRole('heading', { name: EVENT_TITLE })).toBeVisible();
  await expect(page.locator('.detail-img')).toBeVisible(); // affiche affichée
  eventId = page.url().split('/').pop();
});

test('F7 — Alice modifie son événement', async () => {
  // On est encore sur la page de l'événement qu'Alice vient de publier
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByRole('heading', { name: "Modifier l'événement" })).toBeVisible();
  await page.getByLabel('Lieu').fill('Amphi C');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();
  await expect(page.getByText('Amphi C')).toBeVisible();
});

test('F8 — Bob s\'inscrit à la dernière place ; double inscription refusée (409)', async ({ request }) => {
  await apiRegister(request, bob);
  await login(bob);
  await openEvent();
  await expect(page.getByText('1 place(s) restante(s)')).toBeVisible();

  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.getByText('Inscription confirmée !')).toBeVisible();
  await expect(page.getByText('✓ Vous êtes inscrit')).toBeVisible();
  await expect(page.getByText('Plus aucune place disponible')).toBeVisible();

  // Déjà inscrit : l'API refuse (409), même si on contourne l'interface
  const token = await apiToken(request, bob);
  const again = await request.post(`${API}/events/${eventId}/registrations`, { headers: { Authorization: `Bearer ${token}` } });
  expect(again.status()).toBe(409);
});

test('F8 — Chloé arrive trop tard : événement complet (409)', async ({ request }) => {
  await apiRegister(request, chloe);
  await login(chloe);
  await openEvent();
  await expect(page.getByRole('button', { name: 'Complet' })).toBeDisabled();

  const token = await apiToken(request, chloe);
  const res = await request.post(`${API}/events/${eventId}/registrations`, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.status()).toBe(409);
  expect((await res.json()).message).toContain('complet');
});

test('F7 — Bob ne peut ni modifier ni supprimer l\'événement d\'Alice (403)', async ({ request }) => {
  await login(bob);
  await openEvent();
  await expect(page.getByRole('link', { name: 'Modifier' })).toHaveCount(0); // bouton masqué
  await goInApp(`/events/${eventId}/edit`); // Bob tape l'adresse lui-même
  await expect(page.getByText('Accès refusé (403)')).toBeVisible();

  // Le contrôle est fait côté serveur : un appel direct à l'API est aussi refusé
  const token = await apiToken(request, bob);
  const headers = { Authorization: `Bearer ${token}` };
  expect((await request.put(`${API}/events/${eventId}`, { headers, data: { location: 'Piraté' } })).status()).toBe(403);
  expect((await request.delete(`${API}/events/${eventId}`, { headers })).status()).toBe(403);
});

test('F9 · F16 — Alice voit ses inscrits et exporte la liste en CSV', async () => {
  await login(alice);
  await nav('Mes événements').click();
  const card = page.locator('.my-event', { hasText: EVENT_TITLE });
  await expect(card.getByText('1 / 1')).toBeVisible();
  await card.getByRole('button', { name: 'Voir les inscrits' }).click();
  await expect(card.getByRole('cell', { name: bob.email })).toBeVisible();

  await card.getByRole('link', { name: EVENT_TITLE }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter les inscrits (CSV)' }).click();
  const download = await downloadPromise;
  const fs = await import('node:fs/promises');
  const csv = await fs.readFile(await download.path(), 'utf8');
  expect(csv).toContain('Nom');
  expect(csv).toContain(bob.email);
});

test('F11 — Bob commente l\'événement puis supprime son commentaire', async () => {
  await login(bob);
  await openEvent();
  await page.getByPlaceholder(/Posez une question/).fill('Faut-il apporter son ordinateur ?');
  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  const comment = page.locator('.comment', { hasText: 'Faut-il apporter son ordinateur ?' });
  await expect(comment).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Commentaires (1)' })).toBeVisible();

  await comment.getByRole('button', { name: 'Supprimer' }).click();
  await expect(comment).toHaveCount(0);
  await expect(page.getByText('Aucun commentaire pour le moment.')).toBeVisible();
});

test('F14 — Bob ajoute l\'événement à ses favoris', async () => {
  // Bob est toujours connecté et sur la page de l'événement
  await page.getByRole('button', { name: '☆ Ajouter aux favoris' }).click();
  await expect(page.getByRole('button', { name: '★ Retirer des favoris' })).toBeVisible();

  await nav('Favoris').click();
  await expect(page.getByRole('heading', { name: 'Mes favoris' })).toBeVisible();
  await expect(page.getByRole('link', { name: EVENT_TITLE })).toBeVisible();
});

test('F8 — « Mes inscriptions » de Bob, puis désinscription', async () => {
  await nav('Mes inscriptions').click();
  const card = page.locator('.event-card', { hasText: EVENT_TITLE });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Se désinscrire' }).click();
  await expect(card).toHaveCount(0);

  // La place est de nouveau libre
  await openEvent();
  await expect(page.getByText('1 place(s) restante(s)')).toBeVisible();
});

test('F12 — Bob modifie son profil (nom, filière, mot de passe)', async () => {
  await nav(bob.name).click();
  await expect(page.getByRole('heading', { name: 'Mon profil' })).toBeVisible();

  await page.getByLabel('Nom', { exact: true }).fill('Bob Modifié');
  await page.getByLabel('Filière', { exact: true }).fill('MPGL2');
  await page.getByLabel('Mot de passe actuel').fill(bob.password);
  await page.getByLabel('Nouveau mot de passe').fill('NouveauMdp123');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Profil mis à jour.')).toBeVisible();
  await expect(nav('Bob Modifié')).toBeVisible();

  // Le nouveau mot de passe fonctionne
  await login({ email: bob.email, password: 'NouveauMdp123' });
});

test('F13 — l\'administrateur peut modifier l\'événement d\'Alice', async () => {
  await login(admin);
  await expect(page.locator('.badge-admin')).toBeVisible();
  await openEvent();
  await page.getByRole('link', { name: 'Modifier' }).click();
  await page.getByLabel('Lieu').fill('Amphi D (modifié par l\'admin)');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();
  await expect(page.getByText("Amphi D (modifié par l'admin)")).toBeVisible();
});

test('F7 — Alice supprime son événement ; il n\'existe plus (404)', async () => {
  await login(alice);
  await openEvent();
  page.once('dialog', (dialog) => dialog.accept()); // confirmation « Supprimer définitivement ? »
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL(/\/me\/events$/);
  await expect(page.getByText('Événement supprimé.')).toBeVisible();

  await goInApp(`/events/${eventId}`); // l'ancienne adresse de l'événement
  await expect(page.getByText('Page introuvable')).toBeVisible();
});

test('Page 404 pour une adresse inconnue', async () => {
  await goInApp('/cette-page-nexiste-pas');
  await expect(page.getByText('404')).toBeVisible();
  await page.getByRole('link', { name: 'Retour aux événements' }).click();
  await expect(page).toHaveURL(`${BASE}/`);
});
