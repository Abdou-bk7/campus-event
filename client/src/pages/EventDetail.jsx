// F5 : détail d'un événement + inscription / désinscription (F8), favoris, commentaires
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { categoryLabel, formatDate, imageUrl } from '../utils.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import Comments from '../components/Comments.jsx';
import NotFound from './NotFound.jsx';

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useState(location.state?.flash || null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setEvent(await api.get(`/events/${id}`));
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  // Recharge quand l'id change, ou quand l'utilisateur se connecte / déconnecte
  // (la réponse contient isRegistered / canEdit qui dépendent de l'utilisateur)
  useEffect(() => { load(); }, [load, user?._id]);

  // Exécute une action (inscription, favori…) puis recharge l'événement
  async function run(action, successMsg) {
    if (!user) return navigate('/login', { state: { from: location } });
    setBusy(true);
    setActionError(null);
    setFlash(null);
    try {
      await action();
      await load();
      if (successMsg) setFlash(successMsg);
    } catch (err) {
      setActionError(err);
      await load(); // les places ont pu changer entre-temps
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!window.confirm(`Supprimer définitivement « ${event.title} » ?`)) return;
    try {
      await api.del(`/events/${id}`);
      navigate('/me/events', { state: { flash: 'Événement supprimé.' } });
    } catch (err) {
      setActionError(err);
    }
  }

  async function downloadCsv() {
    try {
      const res = await api.raw(`/events/${id}/registrations.csv`);
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: `inscrits-${event.title}.csv` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setActionError(err);
    }
  }

  if (loading) return <div className="container"><Loader /></div>;
  if (error?.status === 404 || error?.status === 400) return <NotFound message="Cet événement n'existe pas ou a été supprimé." />;
  if (error) return <div className="container"><ErrorMessage error={error} onRetry={load} /></div>;

  const past = new Date(event.date) < new Date();
  const cancelled = event.status === 'cancelled';
  const full = event.remainingSeats === 0;
  const fillPct = Math.min(100, Math.round((event.participantsCount / event.capacity) * 100));

  let registerButton;
  if (event.isRegistered) {
    registerButton = (
      <button className="btn btn-outline" disabled={busy || past}
        onClick={() => run(() => api.del(`/events/${id}/registrations`), 'Vous êtes désinscrit.')}>
        Se désinscrire
      </button>
    );
  } else {
    const disabled = busy || full || past || cancelled;
    registerButton = (
      <button className="btn btn-primary btn-lg" disabled={disabled}
        onClick={() => run(() => api.post(`/events/${id}/registrations`), 'Inscription confirmée !')}>
        {cancelled ? 'Événement annulé' : past ? 'Événement passé' : full ? 'Complet' : user ? "S'inscrire" : "Se connecter pour s'inscrire"}
      </button>
    );
  }

  return (
    <div className="container detail">
      <Link to="/" className="back-link">← Tous les événements</Link>

      <article className="card detail-card">
        {event.image && <img className="detail-img" src={imageUrl(event.image)} alt={`Affiche : ${event.title}`} />}
        <div className="detail-body">
          <div className="event-card-top">
            <span className={`badge badge-${event.category}`}>{categoryLabel(event.category)}</span>
            {cancelled && <span className="badge badge-danger">Annulé</span>}
            {past && <span className="badge badge-muted">Passé</span>}
          </div>
          <h1>{event.title}</h1>
          <p className="event-card-club">{event.club}</p>

          <div className="detail-grid">
            <div>
              <ul className="event-meta event-meta-lg">
                <li><span aria-hidden="true">📅</span> {formatDate(event.date)}</li>
                <li><span aria-hidden="true">📍</span> {event.location}</li>
                <li><span aria-hidden="true">👤</span> Organisé par <strong>{event.organizer?.name}</strong></li>
              </ul>
              <h2>Description</h2>
              <p className="description">{event.description}</p>
            </div>

            <aside className="register-box">
              <p className="seats-big"><strong>{event.participantsCount}</strong> / {event.capacity} inscrits</p>
              <div className="progress" aria-hidden="true"><div style={{ width: `${fillPct}%` }} /></div>
              <p className="muted">{full ? 'Plus aucune place disponible' : `${event.remainingSeats} place(s) restante(s)`}</p>

              {flash && <div className="alert alert-success">{flash}</div>}
              <ErrorMessage error={actionError} />
              {registerButton}
              {event.isRegistered && <p className="registered-tag">✓ Vous êtes inscrit</p>}

              {user && (
                <button className="btn btn-ghost" disabled={busy}
                  onClick={() => run(() => (event.isFavorite ? api.del(`/events/${id}/favorite`) : api.post(`/events/${id}/favorite`)))}>
                  {event.isFavorite ? '★ Retirer des favoris' : '☆ Ajouter aux favoris'}
                </button>
              )}

              {event.canEdit && (
                <div className="owner-actions">
                  <p className="muted small">Gestion de l'événement</p>
                  <Link className="btn btn-outline btn-sm" to={`/events/${id}/edit`}>Modifier</Link>
                  <button className="btn btn-outline btn-sm" onClick={downloadCsv}>Exporter les inscrits (CSV)</button>
                  <button className="btn btn-danger btn-sm" onClick={handleDelete}>Supprimer</button>
                </div>
              )}
            </aside>
          </div>
        </div>
      </article>

      <Comments eventId={id} />
    </div>
  );
}
