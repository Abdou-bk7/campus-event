// Carte d'un événement dans les listes (réutilisée par la liste, mes inscriptions, favoris…)
import { Link } from 'react-router-dom';
import { categoryLabel, formatDate, imageUrl } from '../utils.js';

export default function EventCard({ event, children }) {
  const full = event.remainingSeats === 0;
  const past = new Date(event.date) < new Date();
  return (
    <article className={`card event-card cat-${event.category}`}>
      {event.image && <img className="event-card-img" src={imageUrl(event.image)} alt="" loading="lazy" />}
      <div className="event-card-body">
        <div className="event-card-top">
          <span className={`badge badge-${event.category}`}>{categoryLabel(event.category)}</span>
          {event.status === 'cancelled' && <span className="badge badge-danger">Annulé</span>}
          {past && event.status !== 'cancelled' && <span className="badge badge-muted">Passé</span>}
        </div>
        <h3 className="event-card-title">
          <Link to={`/events/${event._id}`}>{event.title}</Link>
        </h3>
        <p className="event-card-club">{event.club}</p>
        <ul className="event-meta">
          <li><span aria-hidden="true">📅</span> {formatDate(event.date)}</li>
          <li><span aria-hidden="true">📍</span> {event.location}</li>
        </ul>
        <div className="event-card-footer">
          <span className={`seats ${full ? 'seats-full' : event.remainingSeats <= 5 ? 'seats-low' : ''}`}>
            {full ? 'Complet' : `${event.remainingSeats} place${event.remainingSeats > 1 ? 's' : ''} restante${event.remainingSeats > 1 ? 's' : ''}`}
          </span>
          {children}
        </div>
      </div>
    </article>
  );
}
