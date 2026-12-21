import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <NavLink to="/" className="brand">Campus<span>Events</span></NavLink>
        <nav className="nav-links">
          <NavLink to="/" end>Événements</NavLink>
          {user ? (
            <>
              <NavLink to="/events/new">Publier</NavLink>
              <NavLink to="/me/registrations">Mes inscriptions</NavLink>
              <NavLink to="/me/events">Mes événements</NavLink>
              <NavLink to="/me/favorites">Favoris</NavLink>
              <NavLink to="/me/profile" className="nav-user" title="Mon profil">
                {user.name}{user.role === 'admin' && <span className="badge badge-admin">admin</span>}
              </NavLink>
              <button className="btn btn-ghost btn-sm" onClick={handleLogout}>Déconnexion</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Connexion</NavLink>
              <NavLink to="/register" className="btn btn-primary btn-sm">S'inscrire</NavLink>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
