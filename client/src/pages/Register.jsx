import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ name: '', email: '', password: '', field: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const set = (k) => (e) => setValues((v) => ({ ...v, [k]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setError(null);
    setErrors({});
    setSubmitting(true);
    try {
      const data = { ...values };
      if (!data.field) delete data.field;
      await register(data);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    } catch (err) {
      if (err.details) setErrors(Object.fromEntries(err.details.map((d) => [d.field, d.message])));
      setError(err);
      setSubmitting(false);
    }
  }

  const input = (name, label, props = {}) => (
    <div className={`field ${errors[name] ? 'has-error' : ''}`}>
      <label htmlFor={name}>{label}</label>
      <input id={name} value={values[name]} onChange={set(name)} {...props} />
      {errors[name] && <p className="field-error">{errors[name]}</p>}
    </div>
  );

  return (
    <div className="container auth-page">
      <form className="card form auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Créer un compte</h1>
        <ErrorMessage error={error} />
        {input('name', 'Nom complet', { autoComplete: 'name', required: true })}
        {input('email', 'Email', { type: 'email', autoComplete: 'email', required: true })}
        {input('password', 'Mot de passe (8 caractères minimum)', { type: 'password', autoComplete: 'new-password', minLength: 8, required: true })}
        {input('field', 'Filière (optionnel)', { placeholder: 'ex. MPGL2' })}
        <button className="btn btn-primary btn-block" disabled={submitting}>{submitting ? 'Création…' : "S'inscrire"}</button>
        <p className="muted center">Déjà inscrit ? <Link to="/login" state={location.state}>Se connecter</Link></p>
      </form>
    </div>
  );
}
