import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Logo, Photo } from '../components/ui';
import { useAuth } from '../lib/auth';

const DEMO = [
  ['Patient', 'patient@medislot.pk', 'Patient@123'],
  ['Doctor', 'imran@medislot.pk', 'Doctor@123'],
  ['Admin', 'admin@medislot.pk', 'Admin@123'],
];

function Shell({ children, title, subtitle }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_1.05fr]">
      <div className="flex flex-col px-6 py-8 sm:px-12 lg:px-20">
        <Logo />
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center py-12">
          <h1 className="display-l animate-rise text-[44px]">{title}</h1>
          <p className="mt-3 animate-rise text-[16px] text-muted">{subtitle}</p>
          <div className="mt-10 animate-rise [animation-delay:100ms]">{children}</div>
        </div>
      </div>
      <div className="relative hidden p-4 lg:block">
        <div className="relative h-full overflow-hidden rounded-[36px]">
          <Photo src="clinic.webp" alt="MediSlot clinic" name="MediSlot" className="h-full w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-pine/80 via-pine/10 to-transparent" />
          <div className="absolute bottom-10 left-10 right-10 text-canvas">
            <ShieldCheck size={28} />
            <p className="mt-4 max-w-md font-display text-[30px] leading-tight">“The slot you pick is the slot you get — guaranteed by the database, not by luck.”</p>
            <p className="mt-3 text-sm text-canvas/70">Every booking is protected against double-booking.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function PasswordInput(props) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input {...props} type={show ? 'text' : 'password'} className="input pr-12" />
      <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
        {show ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault(); setErr(''); setBusy(true);
    try { await login(form.email, form.password); nav(params.get('next') || '/app', { replace: true }); }
    catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }
  return (
    <Shell title="Welcome back." subtitle="Sign in to manage your appointments.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        <div><label className="label" htmlFor="email">Email</label><input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
        <div><label className="label" htmlFor="pw">Password</label><PasswordInput id="pw" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></div>
        {err && <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent" role="alert">{err}</p>}
        <button className="btn-dark w-full !py-4" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17} /></button>
      </form>
      <div className="mt-8 rounded-3xl border border-dashed border-line p-5">
        <div className="eyebrow text-muted">Demo accounts — tap to fill</div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {DEMO.map(([r, e, p]) => (
            <button key={r} type="button" onClick={() => setForm({ email: e, password: p })} className="rounded-2xl bg-surface px-3 py-2.5 text-[13px] font-semibold ring-1 ring-line transition hover:ring-pine">{r}</button>
          ))}
        </div>
      </div>
      <p className="mt-8 text-center text-sm text-muted">New here? <Link to={`/register${params.get('next') ? `?next=${params.get('next')}` : ''}`} className="font-semibold text-accent hover:underline">Create a patient account</Link></p>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [err, setErr] = useState({});
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr({}); setBusy(true);
    try { await register(form); nav(params.get('next') || '/app', { replace: true }); }
    catch (e2) { setErr({ ...(e2.details || {}), _: e2.message }); } finally { setBusy(false); }
  }
  const F = ({ k, label, children }) => (<div><label className="label" htmlFor={k}>{label}</label>{children}{err[k] && <p className="mt-1.5 text-[13px] text-accent">{err[k]}</p>}</div>);
  return (
    <Shell title="Create your account." subtitle="Free for patients. Book in under a minute.">
      <form onSubmit={submit} className="space-y-5" noValidate>
        {F({ k: 'name', label: 'Full name', children: <input id="name" autoComplete="name" className="input" value={form.name} onChange={set('name')} /> })}
        {F({ k: 'email', label: 'Email', children: <input id="email" type="email" autoComplete="email" className="input" value={form.email} onChange={set('email')} /> })}
        {F({ k: 'phone', label: <>Phone <span className="font-normal text-muted">(for SMS reminders)</span></>, children: <input id="phone" type="tel" autoComplete="tel" placeholder="+92 3xx xxxxxxx" className="input" value={form.phone} onChange={set('phone')} /> })}
        {F({ k: 'password', label: 'Password', children: <PasswordInput id="password" autoComplete="new-password" placeholder="At least 8 characters" value={form.password} onChange={set('password')} /> })}
        {err._ && !Object.keys(err).some((k) => k !== '_') && <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sm text-accent" role="alert">{err._}</p>}
        <button className="btn-primary w-full !py-4" disabled={busy}>{busy ? 'Creating account…' : 'Create account'} <ArrowRight size={17} /></button>
      </form>
      <p className="mt-8 text-center text-sm text-muted">Already have an account? <Link to="/login" className="font-semibold text-accent hover:underline">Sign in</Link></p>
    </Shell>
  );
}
