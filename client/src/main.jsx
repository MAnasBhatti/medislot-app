import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import './index.css';
import { AuthProvider, useAuth } from './lib/auth';
import { ToastProvider } from './lib/toast';
import { Spinner } from './components/ui';
import Landing from './pages/Landing';
import Doctors from './pages/Doctors';
import Book from './pages/Book';
import { Login, Register } from './pages/Auth';
import AppShell from './dashboard/AppShell';
import PatientHome from './dashboard/Patient';
import { DoctorToday, HoursEditor, LeaveManager } from './dashboard/Doctor';
import { AdminOverview, AdminAppointments, AdminDoctors, AdminUsers, AdminBook } from './dashboard/Admin';
import { Notifications, Profile } from './dashboard/shared';

function RequireAuth({ children }) {
  const { user, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <div className="grid h-screen place-items-center"><Spinner /></div>;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname)}`} replace />;
  return children;
}

/** Role-based route guard (the API enforces the same rules server-side). */
function Role({ allow, children }) {
  const { user } = useAuth();
  return allow.includes(user.role) ? children : <Navigate to="/app" replace />;
}

function Home() {
  const { user } = useAuth();
  if (user.role === 'ADMIN') return <AdminOverview />;
  if (user.role === 'DOCTOR') return <DoctorToday />;
  return <PatientHome />;
}

function GuestOnly({ children }) {
  const { user, ready } = useAuth();
  if (ready && user) return <Navigate to="/app" replace />;
  return children;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/doctors" element={<Doctors />} />
            <Route path="/doctors/:id" element={<Book />} />
            <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
            <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
            <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
              <Route index element={<Home />} />
              <Route path="notifications" element={<Notifications />} />
              <Route path="profile" element={<Profile />} />
              <Route path="hours" element={<Role allow={['DOCTOR']}><HoursEditor /></Role>} />
              <Route path="leave" element={<Role allow={['DOCTOR']}><LeaveManager /></Role>} />
              <Route path="appointments" element={<Role allow={['ADMIN']}><AdminAppointments /></Role>} />
              <Route path="doctors" element={<Role allow={['ADMIN']}><AdminDoctors /></Role>} />
              <Route path="users" element={<Role allow={['ADMIN']}><AdminUsers /></Role>} />
              <Route path="book" element={<Role allow={['ADMIN']}><AdminBook /></Role>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>,
);
