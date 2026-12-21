// F7 : modification d'un événement (organisateur ou admin), annulation
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client.js';
import EventForm from '../components/EventForm.jsx';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import NotFound from './NotFound.jsx';
import { uploadPoster } from './NewEvent.jsx';

export default function EditEvent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/events/${id}`).then(setEvent).catch(setError).finally(() => setLoading(false));
  }, [id]);

  async function handleSubmit(payload, image) {
    // On n'envoie la date que si elle a changé (une date passée serait refusée)
    if (new Date(payload.date).getTime() === new Date(event.date).getTime()) delete payload.date;
    await api.put(`/events/${id}`, payload);
    if (image) await uploadPoster(id, image);
    navigate(`/events/${id}`, { state: { flash: 'Modifications enregistrées.' } });
  }

  async function toggleCancel() {
    const cancel = event.status !== 'cancelled';
    if (cancel && !window.confirm('Annuler cet événement ? Il ne sera plus visible dans la liste publique.')) return;
    try {
      setEvent(await api.put(`/events/${id}`, { status: cancel ? 'cancelled' : 'published' }));
    } catch (err) {
      setError(err);
    }
  }

  if (loading) return <div className="container"><Loader /></div>;
  if (error?.status === 404 || error?.status === 400) return <NotFound />;
  if (event && !event.canEdit) {
    return (
      <div className="container narrow">
        <div className="alert alert-error">Accès refusé (403) : seul l'organisateur peut modifier cet événement.</div>
        <Link to={`/events/${id}`}>← Retour à l'événement</Link>
      </div>
    );
  }

  return (
    <div className="container narrow">
      <Link to={`/events/${id}`} className="back-link">← Retour à l'événement</Link>
      <h1>Modifier l'événement</h1>
      <ErrorMessage error={error} />
      {event && (
        <>
          <EventForm initial={event} onSubmit={handleSubmit} submitLabel="Enregistrer" minCapacity={Math.max(1, event.participantsCount)} />
          <div className="card danger-zone">
            <div>
              <strong>{event.status === 'cancelled' ? 'Événement annulé' : "Annuler l'événement"}</strong>
              <p className="muted small">
                {event.status === 'cancelled'
                  ? "L'événement n'apparaît plus dans la liste publique."
                  : "L'événement reste consultable mais n'accepte plus d'inscriptions."}
              </p>
            </div>
            <button className="btn btn-outline" onClick={toggleCancel}>
              {event.status === 'cancelled' ? 'Republier' : 'Annuler'}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
