import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function Login() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true }); // retour à la page demandée avant la connexion
    } catch (err) {
      setError(err); // message de l'API, ex. « Email ou mot de passe incorrect »
      setSubmitting(false);
    }
  }

  return (
    <div className="container auth-page">
      <form className="card form auth-card" onSubmit={handleSubmit}>
        <h1>Connexion</h1>
        {sessionExpired && !error && <div className="alert alert-info">Votre session a expiré, reconnectez-vous.</div>}
        <ErrorMessage error={error} />
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="field">
          <label htmlFor="password">Mot de passe</label>
          <input id="password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Connexion…' : 'Se connecter'}</button>
        <p className="muted center">Pas encore de compte ? <Link to="/register" state={location.state}>Créer un compte</Link></p>
      </form>
    </div>
  );
}
