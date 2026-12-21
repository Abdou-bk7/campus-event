import { Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import EventsList from './pages/EventsList.jsx';
import EventDetail from './pages/EventDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import NewEvent from './pages/NewEvent.jsx';
import EditEvent from './pages/EditEvent.jsx';
import MyRegistrations from './pages/MyRegistrations.jsx';
import MyEvents from './pages/MyEvents.jsx';
import Favorites from './pages/Favorites.jsx';
import Profile from './pages/Profile.jsx';
import NotFound from './pages/NotFound.jsx';

export default function App() {
  return (
    <>
      <Navbar />
      <main className="main">
        <Routes>
          {/* Pages publiques */}
          <Route path="/" element={<EventsList />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Pages réservées aux utilisateurs connectés */}
          <Route element={<ProtectedRoute />}>
            <Route path="/events/new" element={<NewEvent />} />
            <Route path="/events/:id/edit" element={<EditEvent />} />
            <Route path="/me/registrations" element={<MyRegistrations />} />
            <Route path="/me/events" element={<MyEvents />} />
            <Route path="/me/favorites" element={<Favorites />} />
            <Route path="/me/profile" element={<Profile />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer className="footer">CampusEvents · Mini-projet Technologies Web Avancées · MPGL2 Polytech</footer>
    </>
  );
}
