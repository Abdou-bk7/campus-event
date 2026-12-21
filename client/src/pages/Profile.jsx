// F12 : consulter et modifier son profil (nom, filière, mot de passe)
import { useState } from 'react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function Profile() {
  const { user, setUser, updateToken } = useAuth();
  const [values, setValues] = useState({ name: user.name, field: user.field || '', currentPassword: '', newPassword: '' });
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [saving, setSaving] = useState(false);

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const body = { name: values.name, field: values.field };
      if (values.newPassword) Object.assign(body, { currentPassword: values.currentPassword, newPassword: values.newPassword });
      const { user: updated, token } = await api.put('/me/profile', body);
      if (token) updateToken(token); // les autres sessions sont déconnectées, celle-ci continue
      setUser(updated);
      setValues((v) => ({ ...v, currentPassword: '', newPassword: '' }));
      setSuccess('Profil mis à jour.');
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="container narrow">
      <h1>Mon profil</h1>
      <form className="card form" onSubmit={handleSubmit}>
        {success && <div className="alert alert-success">{success}</div>}
        <ErrorMessage error={error} />
        <div className="field">
          <label>Email</label>
          <input value={user.email} disabled />
        </div>
        <div className="form-row">
          <div className="field">
            <label htmlFor="name">Nom</label>
            <input id="name" value={values.name} onChange={set('name')} required />
          </div>
          <div className="field">
            <label htmlFor="field">Filière</label>
            <input id="field" value={values.field} onChange={set('field')} />
          </div>
        </div>
        <fieldset className="fieldset">
          <legend>Changer de mot de passe</legend>
          <div className="form-row">
            <div className="field">
              <label htmlFor="currentPassword">Mot de passe actuel</label>
              <input id="currentPassword" type="password" autoComplete="current-password" value={values.currentPassword} onChange={set('currentPassword')} />
            </div>
            <div className="field">
              <label htmlFor="newPassword">Nouveau mot de passe</label>
              <input id="newPassword" type="password" autoComplete="new-password" minLength={8} value={values.newPassword} onChange={set('newPassword')} />
            </div>
          </div>
        </fieldset>
        <p className="muted small">Membre depuis le {new Date(user.createdAt).toLocaleDateString('fr-FR')} · rôle : {user.role === 'admin' ? 'administrateur' : 'étudiant'}</p>
        <div className="form-actions">
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </div>
  );
}
