// F9 : mes événements organisés, avec la liste des inscrits
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from '../api/client.js';
import { categoryLabel, formatDate } from '../utils.js';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function MyEvents() {
  const location = useLocation();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState({});

  const load = () => {
    setLoading(true);
    setError(null);
    api.get('/me/events').then(setEvents).catch(setError).finally(() => setLoading(false));
  };
  useEffect(load, []);

  return (
    <div className="container">
      <div className="page-head">
        <h1>Mes événements organisés</h1>
        <Link className="btn btn-primary" to="/events/new">+ Publier un événement</Link>
      </div>
      {location.state?.flash && <div className="alert alert-success">{location.state.flash}</div>}
      <ErrorMessage error={error} onRetry={load} />
      {loading ? <Loader /> : events.length === 0 ? (
        <EmptyState title="Vous n'avez publié aucun événement">
          <Link className="btn btn-primary" to="/events/new">Publier mon premier événement</Link>
        </EmptyState>
      ) : (
        <div className="stack">
          {events.map((e) => (
            <article key={e._id} className="card my-event">
              <div className="my-event-head">
                <div>
                  <h3><Link to={`/events/${e._id}`}>{e.title}</Link></h3>
                  <p className="muted small">
                    {categoryLabel(e.category)} · {formatDate(e.date)} · {e.location}
                    {e.status === 'cancelled' && <span className="badge badge-danger">Annulé</span>}
                  </p>
                </div>
                <div className="my-event-actions">
                  <span className="seats-pill">{e.participants.length} / {e.capacity}</span>
                  <Link className="btn btn-outline btn-sm" to={`/events/${e._id}/edit`}>Modifier</Link>
                  <button className="btn btn-ghost btn-sm" onClick={() => setOpen((o) => ({ ...o, [e._id]: !o[e._id] }))}>
                    {open[e._id] ? 'Masquer les inscrits' : 'Voir les inscrits'}
                  </button>
                </div>
              </div>
              {open[e._id] && (
                e.participants.length === 0 ? <p className="muted">Aucun inscrit pour le moment.</p> : (
                  <table className="table">
                    <thead><tr><th>#</th><th>Nom</th><th>Email</th><th>Filière</th></tr></thead>
                    <tbody>
                      {e.participants.map((p, i) => (
                        <tr key={p._id}><td>{i + 1}</td><td>{p.name}</td><td>{p.email}</td><td>{p.field || '—'}</td></tr>
                      ))}
                    </tbody>
                  </table>
                )
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
