// Contexte d'authentification : utilisateur connecté, jeton, login / register / logout.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, setUnauthorizedHandler, getToken, TOKEN_KEY } from '../api/client.js';

const AuthContext = createContext(null);

// Lit la date d'expiration (exp, en secondes) contenue dans le JWT
function tokenExpiry(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000;
  } catch {
    return 0;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(getToken);
  const [loading, setLoading] = useState(Boolean(getToken())); // vrai pendant la restauration de session
  const [sessionExpired, setSessionExpired] = useState(false);

  const logout = useCallback((expired = false) => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
    setSessionExpired(expired);
  }, []);

  // Le client HTTP nous prévient quand l'API répond 401 (jeton expiré / invalide)
  useEffect(() => {
    setUnauthorizedHandler(() => logout(true));
  }, [logout]);

  // F2 : au chargement de l'application, on restaure la session à partir du jeton stocké
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    api.get('/auth/me')
      .then(({ user }) => !cancelled && setUser(user))
      .catch(() => !cancelled && logout(true))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // une seule fois au montage

  // Déconnexion automatique à l'expiration du jeton
  useEffect(() => {
    if (!token) return;
    const delay = tokenExpiry(token) - Date.now();
    if (delay <= 0) { logout(true); return; }
    const timer = setTimeout(() => logout(true), Math.min(delay, 2 ** 31 - 1));
    return () => clearTimeout(timer);
  }, [token, logout]);

  const login = useCallback(async (email, password) => {
    const { token, user } = await api.post('/auth/login', { email, password });
    localStorage.setItem(TOKEN_KEY, token);
    setToken(token);
    setUser(user);
    setSessionExpired(false);
    return user;
  }, []);

  // Remplace le jeton (ex. après un changement de mot de passe)
  const updateToken = useCallback((newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  }, []);

  const register = useCallback(async (data) => {
    await api.post('/auth/register', data);
    return login(data.email, data.password); // connexion directe après l'inscription
  }, [login]);

  const value = useMemo(
    () => ({ user, token, loading, sessionExpired, login, register, logout, setUser, updateToken }),
    [user, token, loading, sessionExpired, login, register, logout, updateToken]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans <AuthProvider>');
  return ctx;
}
