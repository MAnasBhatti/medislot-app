import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, X, ArrowRight } from 'lucide-react';
import { Logo } from './ui';
import { useAuth } from '../lib/auth';

export function SiteNav() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const loc = useLocation();
  useEffect(() => setOpen(false), [loc.pathname, loc.hash]);
  useEffect(() => {
    const f = () => setScrolled(window.scrollY > 12);
    f(); window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);
  const links = [['Doctors', '/doctors'], ['Specialties', '/#specialties'], ['How it works', '/#how'], ['For clinics', '/#platform']];
  return (
    <header className={`sticky top-0 z-50 transition-all duration-300 ${scrolled ? 'border-b border-line/70 bg-canvas/85 backdrop-blur-xl' : 'bg-transparent'}`}>
      <div className="container-x flex h-[84px] items-center justify-between">
        <Logo />
        <nav className="hidden items-center gap-10 md:flex" aria-label="Main">
          {links.map(([l, h]) => <a key={l} href={h} className="text-[14px] font-medium text-ink/80 transition hover:text-ink">{l}</a>)}
        </nav>
        <div className="hidden items-center gap-5 md:flex">
          {user ? (
            <Link to="/app" className="btn-dark btn-sm !px-5 !py-2.5">My dashboard <ArrowRight size={15} /></Link>
          ) : (
            <>
              <Link to="/login" className="text-[14px] font-semibold hover:text-accent">Sign in</Link>
              <Link to="/doctors" className="btn-dark btn-sm !px-5 !py-2.5">Book now</Link>
            </>
          )}
        </div>
        <button className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface md:hidden" onClick={() => setOpen(!open)} aria-label="Menu" aria-expanded={open}>
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      {open && (
        <div className="container-x animate-rise pb-6 md:hidden">
          <div className="card flex flex-col gap-1 p-3">
            {links.map(([l, h]) => <a key={l} href={h} className="rounded-2xl px-4 py-3 font-medium hover:bg-canvas">{l}</a>)}
            <div className="mt-2 grid grid-cols-2 gap-2">
              {user ? <Link to="/app" className="btn-dark col-span-2">My dashboard</Link> : (<>
                <Link to="/login" className="btn-secondary">Sign in</Link>
                <Link to="/doctors" className="btn-dark">Book now</Link>
              </>)}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="container-x pb-12 pt-6">
      <div className="grid gap-10 border-t border-line pt-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">Calm, on-time healthcare. Book verified specialists in under a minute — with reminders so no visit slips.</p>
        </div>
        {[
          ['Patients', [['Find a doctor', '/doctors'], ['Create account', '/register'], ['My appointments', '/app']]],
          ['Clinic', [['Doctor portal', '/login'], ['Admin console', '/login'], ['How it works', '/#how']]],
          ['Contact', [['Blue Area, Islamabad', null], ['+92 51 111 633 475', null], ['care@medislot.pk', null]]],
        ].map(([t, items]) => (
          <div key={t}>
            <div className="eyebrow mb-4 text-muted">{t}</div>
            <ul className="space-y-2.5 text-sm">
              {items.map(([l, h]) => <li key={l}>{h ? <Link to={h} className="text-ink/80 hover:text-accent">{l}</Link> : <span className="text-ink/80">{l}</span>}</li>)}
            </ul>
          </div>
        ))}
      </div>
      <div className="mt-12 flex flex-col justify-between gap-3 text-[13px] text-muted sm:flex-row">
        <span>© {new Date().getFullYear()} MediSlot Clinics. Made with care in Islamabad.</span>
        <span className="flex gap-6"><a href="#" className="hover:text-ink">Privacy</a><a href="#" className="hover:text-ink">Terms</a></span>
      </div>
    </footer>
  );
}

export function PublicLayout({ children }) {
  return (<><SiteNav /><main>{children}</main><SiteFooter /></>);
}

export { NavLink };
