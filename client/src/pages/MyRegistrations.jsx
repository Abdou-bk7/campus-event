// F8 : page « Mes inscriptions »
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import EventCard from '../components/EventCard.jsx';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function MyRegistrations() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    setError(null);
    api.get('/me/registrations').then(setEvents).catch(setError).finally(() => setLoading(false));
  };
  useEffect(load, []);

  async function unregister(id) {
    try {
      await api.del(`/events/${id}/registrations`);
      setEvents((list) => list.filter((e) => e._id !== id));
    } catch (err) {
      setError(err);
    }
  }

  const now = new Date();
  const upcoming = events.filter((e) => new Date(e.date) >= now);
  const past = events.filter((e) => new Date(e.date) < now);

  return (
    <div className="container">
      <h1>Mes inscriptions</h1>
      <ErrorMessage error={error} onRetry={load} />
      {loading ? <Loader /> : events.length === 0 ? (
        <EmptyState title="Vous n'êtes inscrit à aucun événement">
          <Link className="btn btn-primary" to="/">Parcourir les événements</Link>
        </EmptyState>
      ) : (
        <>
          <h2 className="section-title">À venir ({upcoming.length})</h2>
          {upcoming.length === 0 ? <p className="muted">Aucun événement à venir.</p> : (
            <div className="grid">
              {upcoming.map((e) => (
                <EventCard key={e._id} event={e}>
                  <button className="btn btn-outline btn-sm" onClick={() => unregister(e._id)}>Se désinscrire</button>
                </EventCard>
              ))}
            </div>
          )}
          {past.length > 0 && (
            <>
              <h2 className="section-title">Passés ({past.length})</h2>
              <div className="grid faded">{past.map((e) => <EventCard key={e._id} event={e} />)}</div>
            </>
          )}
        </>
      )}
    </div>
  );
}
