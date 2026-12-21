// F11 : commentaires d'un événement
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import Loader from './Loader.jsx';
import ErrorMessage from './ErrorMessage.jsx';

export default function Comments({ eventId }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    api.get(`/events/${eventId}/comments`)
      .then(setComments)
      .catch(setError)
      .finally(() => setLoading(false));
  }, [eventId]);

  useEffect(load, [load]);

  async function submit(e) {
    e.preventDefault();
    setSending(true);
    setError(null);
    try {
      const created = await api.post(`/events/${eventId}/comments`, { text });
      setComments((c) => [created, ...c]);
      setText('');
    } catch (err) {
      setError(err);
    } finally {
      setSending(false);
    }
  }

  async function remove(id) {
    try {
      await api.del(`/comments/${id}`);
      setComments((c) => c.filter((x) => x._id !== id));
    } catch (err) {
      setError(err);
    }
  }

  return (
    <section className="comments">
      <h2>Commentaires ({comments.length})</h2>
      <ErrorMessage error={error} />
      {user ? (
        <form className="comment-form" onSubmit={submit}>
          <textarea
            rows={2} maxLength={500} placeholder="Posez une question ou laissez un mot…"
            value={text} onChange={(e) => setText(e.target.value)}
          />
          <div className="comment-form-footer">
            <small>{text.length}/500</small>
            <button className="btn btn-primary btn-sm" disabled={sending || !text.trim()}>Publier</button>
          </div>
        </form>
      ) : (
        <p className="muted"><Link to="/login">Connectez-vous</Link> pour commenter.</p>
      )}
      {loading ? <Loader /> : comments.length === 0 ? (
        <p className="muted">Aucun commentaire pour le moment.</p>
      ) : (
        <ul className="comment-list">
          {comments.map((c) => (
            <li key={c._id} className="comment">
              <div className="comment-head">
                <strong>{c.author?.name ?? 'Utilisateur supprimé'}</strong>
                <small>{new Date(c.createdAt).toLocaleString('fr-FR')}</small>
                {user && (c.author?._id === user._id || user.role === 'admin') && (
                  <button className="link-btn" onClick={() => remove(c._id)}>Supprimer</button>
                )}
              </div>
              <p>{c.text}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
