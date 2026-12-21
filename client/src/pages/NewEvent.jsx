// F6 : publication d'un événement
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import EventForm from '../components/EventForm.jsx';

export async function uploadPoster(eventId, file) {
  const form = new FormData();
  form.append('image', file);
  return api.post(`/events/${eventId}/image`, form);
}

export default function NewEvent() {
  const navigate = useNavigate();

  async function handleSubmit(payload, image) {
    const event = await api.post('/events', payload);
    if (image) await uploadPoster(event._id, image);
    navigate(`/events/${event._id}`, { state: { flash: 'Événement publié !' } });
  }

  return (
    <div className="container narrow">
      <h1>Publier un événement</h1>
      <EventForm onSubmit={handleSubmit} submitLabel="Publier l'événement" />
    </div>
  );
}
