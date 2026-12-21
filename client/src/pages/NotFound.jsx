import { Link } from 'react-router-dom';

export default function NotFound({ message = "La page demandée n'existe pas." }) {
  return (
    <div className="container state state-empty notfound">
      <p className="notfound-code">404</p>
      <p className="state-title">Page introuvable</p>
      <p className="muted">{message}</p>
      <Link className="btn btn-primary" to="/">Retour aux événements</Link>
    </div>
  );
}
