// Formulaire réutilisé pour la publication (F6) et la modification (F7) d'un événement.
// Les erreurs de validation renvoyées par l'API (422) sont affichées sous chaque champ.
import { useState } from 'react';
import { CATEGORIES } from '../utils.js';
import ErrorMessage from './ErrorMessage.jsx';

// Convertit une date ISO en valeur pour <input type="datetime-local"> (heure locale)
const toLocalInput = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

const EMPTY = { title: '', description: '', club: '', category: 'autre', date: '', location: '', capacity: 20 };

export default function EventForm({ initial, submitLabel = 'Publier', onSubmit, minCapacity = 1 }) {
  const [values, setValues] = useState(() =>
    initial ? { ...EMPTY, ...initial, date: toLocalInput(initial.date) } : EMPTY
  );
  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (field) => (e) => setValues((v) => ({ ...v, [field]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setErrors({});
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = {
        title: values.title,
        description: values.description,
        club: values.club,
        category: values.category,
        date: values.date ? new Date(values.date).toISOString() : '',
        location: values.location,
        capacity: Number(values.capacity),
      };
      await onSubmit(payload, image);
    } catch (err) {
      // Erreurs champ par champ renvoyées par l'API (details: [{ field, message }])
      if (err.details) {
        setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      }
      setFormError(err.message);
      setSubmitting(false);
    }
  }

  const field = (name, label, input) => (
    <div className={`field ${errors[name] ? 'has-error' : ''}`}>
      <label htmlFor={name}>{label}</label>
      {input}
      {errors[name] && <p className="field-error">{errors[name]}</p>}
    </div>
  );

  return (
    <form className="form card" onSubmit={handleSubmit} noValidate>
      <ErrorMessage error={formError} />
      {field('title', 'Titre', <input id="title" value={values.title} onChange={set('title')} maxLength={100} required />)}
      {field('description', 'Description',
        <textarea id="description" rows={5} value={values.description} onChange={set('description')} required />)}
      <div className="form-row">
        {field('club', 'Club', <input id="club" value={values.club} onChange={set('club')} required />)}
        {field('category', 'Catégorie',
          <select id="category" value={values.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>)}
      </div>
      <div className="form-row">
        {field('date', 'Date et heure',
          <input id="date" type="datetime-local" value={values.date} onChange={set('date')} required />)}
        {field('capacity', 'Capacité',
          <input id="capacity" type="number" min={minCapacity} value={values.capacity} onChange={set('capacity')} required />)}
      </div>
      {field('location', 'Lieu', <input id="location" value={values.location} onChange={set('location')} required />)}
      {field('image', 'Affiche (optionnel, JPEG/PNG/WebP, 2 Mo max)',
        <input id="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImage(e.target.files[0] || null)} />)}
      <div className="form-actions">
        <button className="btn btn-primary" type="submit" disabled={submitting}>
          {submitting ? 'Enregistrement…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
