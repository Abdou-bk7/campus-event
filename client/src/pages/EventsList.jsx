// Page d'accueil : liste des événements à venir, recherche, filtre (F3, F4) et pagination (F10).
// Les critères sont gardés dans l'URL (?q=&category=&page=) : on peut partager ou recharger la page.
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client.js';
import { CATEGORIES } from '../utils.js';
import EventCard from '../components/EventCard.jsx';
import Pagination from '../components/Pagination.jsx';
import Loader from '../components/Loader.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';

const LIMIT = 9;

export default function EventsList() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const page = Number(params.get('page')) || 1;

  const [search, setSearch] = useState(q);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reload, setReload] = useState(0);

  // On part toujours de l'URL actuelle (window.location) et non d'une copie mémorisée :
  // sinon la recherche différée (debounce) écraserait un filtre choisi entre-temps.
  const update = (changes) => {
    const next = new URLSearchParams(window.location.search);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    setParams(next);
  };

  // Si l'URL change (bouton « Précédent » du navigateur…), on resynchronise le champ
  useEffect(() => { setSearch((s) => (s.trim() === q ? s : q)); }, [q]);

  // Recherche « au fil de la frappe » avec un délai (debounce) de 300 ms
  useEffect(() => {
    if (search.trim() === q) return;
    const t = setTimeout(() => update({ q: search.trim(), page: '' }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  // Rechargement à chaque changement de critère : le filtrage est fait par l'API
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api.get('/events', { q, category, page, limit: LIMIT })
      .then((res) => !cancelled && setData(res))
      .catch((err) => !cancelled && setError(err))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [q, category, page, reload]);

  return (
    <div className="container">
      <section className="hero">
        <h1>Les événements du campus</h1>
        <p>Découvrez les activités des clubs et réservez votre place en un clic.</p>
      </section>

      <div className="filters card">
        <input
          type="search" className="search-input" placeholder="Rechercher un événement par titre…"
          value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Rechercher"
        />
        <div className="chips" role="group" aria-label="Catégorie">
          <button className={`chip ${!category ? 'active' : ''}`} onClick={() => update({ category: '', page: '' })}>Toutes</button>
          {CATEGORIES.map((c) => (
            <button
              key={c.value}
              className={`chip chip-${c.value} ${category === c.value ? 'active' : ''}`}
              onClick={() => update({ category: c.value, page: '' })}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? <Loader /> : error ? (
        <ErrorMessage error={error} onRetry={() => setReload((n) => n + 1)} />
      ) : data.items.length === 0 ? (
        <EmptyState title="Aucun événement trouvé">
          <p className="muted">Essayez un autre mot-clé ou une autre catégorie.</p>
        </EmptyState>
      ) : (
        <>
          <p className="muted result-count">{data.total} événement{data.total > 1 ? 's' : ''} à venir</p>
          <div className="grid">
            {data.items.map((e) => <EventCard key={e._id} event={e} />)}
          </div>
          <Pagination page={data.page} totalPages={data.totalPages} onChange={(p) => update({ page: p > 1 ? String(p) : '' })} />
        </>
      )}
    </div>
  );
}
