// Bonus F14 : mes favoris
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import EventCard from '../components/EventCard.jsx';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

export default function Favorites() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/me/favorites').then(setEvents).catch(setError).finally(() => setLoading(false));
  }, []);

  async function removeFav(id) {
    try {
      await api.del(`/events/${id}/favorite`);
      setEvents((l) => l.filter((e) => e._id !== id));
    } catch (err) {
      setError(err);
    }
  }

  return (
    <div className="container">
      <h1>Mes favoris</h1>
      <ErrorMessage error={error} />
      {loading ? <Loader /> : events.length === 0 ? (
        <EmptyState title="Aucun favori">
          <p className="muted">Ajoutez des événements à vos favoris depuis leur page de détail.</p>
          <Link className="btn btn-primary" to="/">Parcourir les événements</Link>
        </EmptyState>
      ) : (
        <div className="grid">
          {events.map((e) => (
            <EventCard key={e._id} event={e}>
              <button className="btn btn-ghost btn-sm" onClick={() => removeFav(e._id)}>★ Retirer</button>
            </EventCard>
          ))}
        </div>
      )}
    </div>
  );
}
