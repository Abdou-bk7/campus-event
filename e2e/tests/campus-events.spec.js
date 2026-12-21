// Test fonctionnel complet de CampusEvents : un scénario qui parcourt toutes les
// fonctionnalités (F1 à F16) dans un vrai navigateur, comme le ferait un utilisateur.
//
// Les acteurs :
//   - un visiteur non connecté
//   - Alice : nouvelle étudiante créée via le formulaire, elle publie un événement (organisatrice)
//   - Bob   : étudiant qui s'inscrit, commente, met en favori, modifie son profil
//   - Chloé : étudiante qui arrive trop tard (événement complet -> 409)
//   - l'administrateur du seed (F13)
import { test, expect } from '@playwright/test';

test.describe.configure({ mode: 'serial' }); // chaque test dépend du précédent

const API = 'http://localhost:5000/api';
const RUN = Date.now();
const alice = { name: 'Alice E2E', email: `alice.${RUN}@campus.tn`, password: 'Password123' };
const bob = { name: 'Bob E2E', email: `bob.${RUN}@campus.tn`, password: 'Password123' };
const chloe = { name: 'Chloe E2E', email: `chloe.${RUN}@campus.tn`, password: 'Password123' };
const EVENT_TITLE = `Atelier E2E ${RUN}`;
let eventId;

// Petite image PNG (1x1 pixel) pour tester le téléversement de l'affiche
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

// ---------- Aides ----------
async function login(page, { email, password }) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Mot de passe').fill(password);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('button', { name: 'Déconnexion' })).toBeVisible();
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

test('F3 · F4 · F10 — un visiteur consulte, recherche, filtre et pagine les événements', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Les événements du campus' })).toBeVisible();
  await expect(page.locator('.event-card').first()).toBeVisible();
  await expect(page.locator('.event-card').first()).toContainText(/places? restantes?|Complet/);

  // F10 : pagination (9 événements par page, le seed en contient 12)
  await expect(page.locator('.event-card')).toHaveCount(9);
  await page.getByRole('button', { name: 'Suivant ›' }).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.event-card').first()).toBeVisible();

  // F4 : recherche par mot-clé + filtre par catégorie (traités par l'API)
  await page.goto('/');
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

test('F5 · F2 — le visiteur voit le détail, doit se connecter pour s\'inscrire', async ({ page }) => {
  await page.goto('/?q=hackathon');
  await page.getByRole('link', { name: 'Hackathon 24 h' }).click();
  await expect(page.getByRole('heading', { name: 'Hackathon 24 h' })).toBeVisible();
  await expect(page.getByText('Organisé par')).toBeVisible();
  await expect(page.getByText(/\/ 60 inscrits/)).toBeVisible();

  // Bouton d'inscription -> redirection vers la connexion (page protégée)
  await page.getByRole('button', { name: "Se connecter pour s'inscrire" }).click();
  await expect(page).toHaveURL(/\/login$/);

  // Une page réservée redirige aussi vers la connexion
  await page.goto('/me/registrations');
  await expect(page).toHaveURL(/\/login$/);
});

test('F1 — Alice crée son compte (erreurs de l\'API affichées), puis se déconnecte et se reconnecte', async ({ page }) => {
  await page.goto('/register');
  await page.getByLabel('Nom complet').fill(alice.name);
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel(/Mot de passe/).fill('court');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.locator('.field-error')).toContainText('au moins 8 caractères'); // 422 de l'API

  await page.getByLabel(/Mot de passe/).fill(alice.password);
  await page.getByLabel(/Filière/).fill('MPGL2');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.getByRole('link', { name: alice.name })).toBeVisible(); // connectée

  // Email déjà utilisé -> 409
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await page.goto('/register');
  await page.getByLabel('Nom complet').fill('Doublon');
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel(/Mot de passe/).fill('Password123');
  await page.getByRole('button', { name: "S'inscrire" }).click();
  await expect(page.locator('.alert-error')).toContainText('existe déjà');

  // Mauvais mot de passe -> 401
  await page.goto('/login');
  await page.getByLabel('Email').fill(alice.email);
  await page.getByLabel('Mot de passe').fill('mauvais-mdp');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.locator('.alert-error')).toContainText('incorrect');

  await login(page, alice);
});

test('F2 — la session survit au rechargement, et un jeton invalide renvoie à la connexion', async ({ page }) => {
  await login(page, alice);
  await page.reload();
  await expect(page.getByRole('link', { name: alice.name })).toBeVisible();

  // Jeton expiré / falsifié -> retour à la connexion avec un message
  await page.evaluate(() => localStorage.setItem('campus_token', 'jeton.falsifie.xxx'));
  await page.goto('/me/events');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Votre session a expiré')).toBeVisible();
});

test('F6 · F15 — Alice publie un événement (validation API, puis succès avec affiche)', async ({ page }) => {
  await login(page, alice);
  await page.getByRole('link', { name: 'Publier', exact: true }).click();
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

test('F7 — Alice modifie son événement', async ({ page }) => {
  await login(page, alice);
  await page.goto(`/events/${eventId}`);
  await page.getByRole('link', { name: 'Modifier' }).click();
  await expect(page.getByRole('heading', { name: "Modifier l'événement" })).toBeVisible();
  await page.getByLabel('Lieu').fill('Amphi C');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();
  await expect(page.getByText('Amphi C')).toBeVisible();
});

test('F8 — Bob s\'inscrit à la dernière place ; double inscription refusée (409)', async ({ page, request }) => {
  await apiRegister(request, bob);
  await login(page, bob);
  await page.goto(`/events/${eventId}`);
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

test('F8 — Chloé arrive trop tard : événement complet (409)', async ({ page, request }) => {
  await apiRegister(request, chloe);
  await login(page, chloe);
  await page.goto(`/events/${eventId}`);
  await expect(page.getByRole('button', { name: 'Complet' })).toBeDisabled();

  const token = await apiToken(request, chloe);
  const res = await request.post(`${API}/events/${eventId}/registrations`, { headers: { Authorization: `Bearer ${token}` } });
  expect(res.status()).toBe(409);
  expect((await res.json()).message).toContain('complet');
});

test('F7 — Bob ne peut ni modifier ni supprimer l\'événement d\'Alice (403)', async ({ page, request }) => {
  await login(page, bob);
  await page.goto(`/events/${eventId}`);
  await expect(page.getByRole('link', { name: 'Modifier' })).toHaveCount(0); // bouton masqué
  await page.goto(`/events/${eventId}/edit`);
  await expect(page.getByText('Accès refusé (403)')).toBeVisible();

  // Le contrôle est fait côté serveur : un appel direct à l'API est aussi refusé
  const token = await apiToken(request, bob);
  const headers = { Authorization: `Bearer ${token}` };
  expect((await request.put(`${API}/events/${eventId}`, { headers, data: { location: 'Piraté' } })).status()).toBe(403);
  expect((await request.delete(`${API}/events/${eventId}`, { headers })).status()).toBe(403);
});

test('F9 · F16 — Alice voit ses inscrits et exporte la liste en CSV', async ({ page }) => {
  await login(page, alice);
  await page.getByRole('link', { name: 'Mes événements' }).click();
  const card = page.locator('.my-event', { hasText: EVENT_TITLE });
  await expect(card.getByText('1 / 1')).toBeVisible();
  await card.getByRole('button', { name: 'Voir les inscrits' }).click();
  await expect(card.getByRole('cell', { name: bob.email })).toBeVisible();

  await page.goto(`/events/${eventId}`);
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter les inscrits (CSV)' }).click();
  const download = await downloadPromise;
  const fs = await import('node:fs/promises');
  const csv = await fs.readFile(await download.path(), 'utf8');
  expect(csv).toContain('Nom');
  expect(csv).toContain(bob.email);
});

test('F11 — Bob commente l\'événement puis supprime son commentaire', async ({ page }) => {
  await login(page, bob);
  await page.goto(`/events/${eventId}`);
  await page.getByPlaceholder(/Posez une question/).fill('Faut-il apporter son ordinateur ?');
  await page.getByRole('button', { name: 'Publier', exact: true }).click();
  const comment = page.locator('.comment', { hasText: 'Faut-il apporter son ordinateur ?' });
  await expect(comment).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Commentaires (1)' })).toBeVisible();

  await comment.getByRole('button', { name: 'Supprimer' }).click();
  await expect(comment).toHaveCount(0);
  await expect(page.getByText('Aucun commentaire pour le moment.')).toBeVisible();
});

test('F14 — Bob ajoute l\'événement à ses favoris', async ({ page }) => {
  await login(page, bob);
  await page.goto(`/events/${eventId}`);
  await page.getByRole('button', { name: '☆ Ajouter aux favoris' }).click();
  await expect(page.getByRole('button', { name: '★ Retirer des favoris' })).toBeVisible();

  await page.getByRole('link', { name: 'Favoris' }).click();
  await expect(page.getByRole('heading', { name: 'Mes favoris' })).toBeVisible();
  await expect(page.getByRole('link', { name: EVENT_TITLE })).toBeVisible();
});

test('F8 — « Mes inscriptions » de Bob, puis désinscription', async ({ page }) => {
  await login(page, bob);
  await page.getByRole('link', { name: 'Mes inscriptions' }).click();
  const card = page.locator('.event-card', { hasText: EVENT_TITLE });
  await expect(card).toBeVisible();
  await card.getByRole('button', { name: 'Se désinscrire' }).click();
  await expect(card).toHaveCount(0);

  // La place est de nouveau libre
  await page.goto(`/events/${eventId}`);
  await expect(page.getByText('1 place(s) restante(s)')).toBeVisible();
});

test('F12 — Bob modifie son profil (nom, filière, mot de passe)', async ({ page }) => {
  await login(page, bob);
  await page.getByRole('link', { name: bob.name }).click();
  await expect(page.getByRole('heading', { name: 'Mon profil' })).toBeVisible();

  await page.getByLabel('Nom', { exact: true }).fill('Bob Modifié');
  await page.getByLabel('Filière', { exact: true }).fill('MPGL2');
  await page.getByLabel('Mot de passe actuel').fill(bob.password);
  await page.getByLabel('Nouveau mot de passe').fill('NouveauMdp123');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Profil mis à jour.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Bob Modifié' })).toBeVisible();

  // Le nouveau mot de passe fonctionne
  await page.getByRole('button', { name: 'Déconnexion' }).click();
  await login(page, { email: bob.email, password: 'NouveauMdp123' });
});

test('F13 — l\'administrateur peut modifier l\'événement d\'Alice', async ({ page }) => {
  await login(page, { email: 'admin@campus.tn', password: 'Admin12345' });
  await expect(page.locator('.badge-admin')).toBeVisible();
  await page.goto(`/events/${eventId}/edit`);
  await page.getByLabel('Lieu').fill('Amphi D (modifié par l\'admin)');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Modifications enregistrées.')).toBeVisible();
  await expect(page.getByText("Amphi D (modifié par l'admin)")).toBeVisible();
});

test('F7 — Alice supprime son événement ; il n\'existe plus (404)', async ({ page }) => {
  await login(page, alice);
  await page.goto(`/events/${eventId}`);
  page.once('dialog', (dialog) => dialog.accept()); // confirmation « Supprimer définitivement ? »
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await expect(page).toHaveURL(/\/me\/events$/);
  await expect(page.getByText('Événement supprimé.')).toBeVisible();

  await page.goto(`/events/${eventId}`);
  await expect(page.getByText('Page introuvable')).toBeVisible();
});

test('Page 404 pour une adresse inconnue', async ({ page }) => {
  await page.goto('/cette-page-nexiste-pas');
  await expect(page.getByText('404')).toBeVisible();
  await page.getByRole('link', { name: 'Retour aux événements' }).click();
  await expect(page).toHaveURL('http://localhost:5173/');
});
