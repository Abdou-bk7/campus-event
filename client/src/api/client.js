// Client HTTP unique : toutes les requêtes vers l'API passent par ici.
// - ajoute automatiquement le jeton JWT (Authorization: Bearer ...)
// - transforme les réponses d'erreur en exceptions ApiError (message + détails)
// - prévient l'AuthContext quand le jeton est refusé (401) pour revenir à la connexion
const BASE_URL = (import.meta.env.VITE_API_URL || '') + '/api';
export const TOKEN_KEY = 'campus_token';

export class ApiError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export const getToken = () => localStorage.getItem(TOKEN_KEY);

async function request(path, { method = 'GET', body, query, raw = false } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (query) {
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
    });
  }

  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const isForm = body instanceof FormData;
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(url, { method, headers, body: isForm ? body : body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, "Impossible de joindre le serveur. Vérifiez que l'API est démarrée.");
  }

  if (res.status === 401 && token) onUnauthorized(); // jeton expiré ou invalide
  if (res.status === 204) return null;
  if (raw && res.ok) return res;

  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.message || `Erreur ${res.status}`, data?.details);
  return data;
}

export const api = {
  get: (path, query) => request(path, { query }),
  post: (path, body) => request(path, { method: 'POST', body }),
  put: (path, body) => request(path, { method: 'PUT', body }),
  del: (path) => request(path, { method: 'DELETE' }),
  raw: (path) => request(path, { raw: true }),
};
