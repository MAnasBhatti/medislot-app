import { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { LayoutGrid, CalendarDays, Stethoscope, Users, Bell, UserRound, LogOut, Clock4, Plane, PlusCircle, Menu, X, Search } from 'lucide-react';
import { Logo, useApi } from '../components/ui';
import { useAuth } from '../lib/auth';

const NAV = {
  PATIENT: [['/app', 'My appointments', CalendarDays, true], ['/doctors', 'Find a doctor', Search], ['/app/notifications', 'Notifications', Bell], ['/app/profile', 'Profile', UserRound]],
  DOCTOR: [['/app', 'Today’s schedule', CalendarDays, true], ['/app/hours', 'Working hours', Clock4], ['/app/leave', 'Leave & time off', Plane], ['/app/notifications', 'Notifications', Bell], ['/app/profile', 'Profile', UserRound]],
  ADMIN: [['/app', 'Overview', LayoutGrid, true], ['/app/appointments', 'Appointments', CalendarDays], ['/app/book', 'Book for patient', PlusCircle], ['/app/doctors', 'Doctors', Stethoscope], ['/app/users', 'Users', Users], ['/app/notifications', 'Notifications', Bell]],
};
const ROLE_LABEL = { PATIENT: 'Patient', DOCTOR: 'Doctor portal', ADMIN: 'Admin console' };

export default function AppShell() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const loc = useLocation();
  const notes = useApi('/me/notifications', [loc.pathname]);
  useEffect(() => setOpen(false), [loc.pathname]);
  const unread = notes.data?.unread || 0;

  const Side = (
    <div className="flex h-full flex-col bg-pine px-5 py-7 text-canvas">
      <div className="flex items-center justify-between px-2"><Logo light /><button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button></div>
      <div className="eyebrow mt-8 px-3 text-mint/70">{ROLE_LABEL[user.role]}</div>
      <nav className="mt-3 flex flex-col gap-1" aria-label="Dashboard">
        {NAV[user.role].map(([to, label, Icon, end]) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-3 rounded-2xl px-4 py-3 text-[14.5px] font-medium transition ${isActive ? 'bg-white/10 text-canvas' : 'text-canvas/65 hover:bg-white/5 hover:text-canvas'}`}>
            <Icon size={18} /> <span className="flex-1">{label}</span>
            {label === 'Notifications' && unread > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-white">{unread}</span>}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto rounded-3xl bg-white/5 p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-mint font-display text-lg text-pine">{user.name[0]}</div>
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold">{user.name}</div><div className="truncate text-xs text-canvas/60">{user.email}</div></div>
        </div>
        <button onClick={logout} className="mt-4 flex w-full items-center justify-center gap-2 rounded-full border border-white/15 py-2.5 text-[13px] font-semibold hover:bg-white/10"><LogOut size={15} /> Sign out</button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[272px_1fr]">
      <aside className="sticky top-0 hidden h-screen lg:block">{Side}</aside>
      {open && <div className="fixed inset-0 z-50 bg-ink/40 lg:hidden" onClick={() => setOpen(false)}><div className="h-full w-[280px]" onClick={(e) => e.stopPropagation()}>{Side}</div></div>}
      <div className="min-w-0">
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-line bg-canvas/90 px-5 py-4 backdrop-blur-xl lg:hidden">
          <button onClick={() => setOpen(true)} className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" aria-label="Open menu"><Menu size={18} /></button>
          <Logo />
          <Link to="/app/notifications" className="relative grid h-10 w-10 place-items-center rounded-full border border-line bg-surface" aria-label="Notifications"><Bell size={18} />{unread > 0 && <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-accent" />}</Link>
        </header>
        <main className="mx-auto max-w-[1180px] px-5 py-8 sm:px-8 lg:px-12 lg:py-12"><Outlet /></main>
      </div>
    </div>
  );
}

export function PageHead({ eyebrow, title, action, sub }) {
  return (
    <div className="mb-9 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
      <div>
        {eyebrow && <div className="eyebrow text-muted">{eyebrow}</div>}
        <h1 className="display-l mt-2 text-[clamp(2.2rem,4vw,2.9rem)]">{title}</h1>
        {sub && <p className="mt-2 text-[15px] text-muted">{sub}</p>}
      </div>
      {action}
    </div>
  );
}
