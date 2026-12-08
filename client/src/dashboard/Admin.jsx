import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, CalendarCog, ChevronLeft, ChevronRight, MoreHorizontal, TrendingUp, UserPlus, ArrowRight } from 'lucide-react';
import { api, fmtDateTime, fmtLongDate, fmtTime, money } from '../lib/api';
import { useToast } from '../lib/toast';
import { useApi, Photo, StatusBadge, Spinner, Modal, Empty, ErrorNote } from '../components/ui';
import SlotPicker from '../components/SlotPicker';
import { PageHead } from './AppShell';
import { ConfirmModal } from './shared';
import { HoursEditor, LeaveManager } from './Doctor';

function StatCard({ label, value, sub, accent }) {
  return (
    <div className={`rounded-[28px] p-6 ${accent ? 'bg-accent text-white' : 'card'}`}>
      <div className={`text-[13.5px] font-semibold ${accent ? 'text-white/90' : 'text-muted'}`}>{label}</div>
      <div className="display-l mt-3 text-[46px] leading-none">{value}</div>
      <div className={`mt-3 text-[13px] ${accent ? 'text-white/80' : 'text-muted'}`}>{sub}</div>
    </div>
  );
}

function BarChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.count));
  return (
    <div className="flex items-end gap-2" role="img" aria-label="Bookings created per day, last 14 days">
      {data.map((d, i) => (
        <div key={d.day} className="group flex flex-1 flex-col items-center gap-2">
          <div className="relative flex h-40 w-full items-end">
            <div className={`w-full rounded-t-[10px] rounded-b-[4px] transition-all ${i === data.length - 1 ? 'bg-accent' : 'bg-pine/85 group-hover:bg-pine'}`} style={{ height: `${Math.max(4, (d.count / max) * 100)}%` }} />
            <span className="absolute -top-6 left-1/2 -translate-x-1/2 rounded-md bg-ink px-1.5 py-0.5 text-[11px] font-semibold text-white opacity-0 transition group-hover:opacity-100">{d.count}</span>
          </div>
          <span className="text-[10.5px] text-muted">{new Date(`${d.day}T12:00:00`).getDate()}</span>
        </div>
      ))}
    </div>
  );
}

export function AdminOverview() {
  const stats = useApi('/admin/stats');
  const recent = useApi('/admin/appointments?pageSize=6');
  const s = stats.data;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Karachi' }).format(new Date()));
  return (
    <div>
      <PageHead eyebrow={fmtLongDate(new Date().toISOString())} title={<>{hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}, <em className="italic">Admin.</em></>}
        action={<Link to="/app/book" className="btn-dark"><Plus size={16} /> New appointment</Link>} />
      <ErrorNote error={stats.error} onRetry={stats.reload} />
      {!s ? <Spinner /> : (<>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard accent label="Today’s bookings" value={s.todayBookings} sub="Visits scheduled today" />
          <StatCard label="Upcoming (7 days)" value={s.upcoming7d} sub={`Across ${s.users.DOCTOR || 0} doctors`} />
          <StatCard label="Cancellation rate" value={`${(s.cancellationRate * 100).toFixed(1)}%`} sub="Last 30 days" />
          <StatCard label="Reminders sent" value={s.remindersSent.toLocaleString()} sub="Email + SMS" />
        </div>
        <div className="mt-5 grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <div className="card p-7">
            <div className="flex items-center justify-between"><h2 className="text-[19px] font-bold">New bookings</h2><span className="chip bg-mint text-pine"><TrendingUp size={13} /> Last 14 days</span></div>
            <div className="mt-8"><BarChart data={s.bookingsPerDay} /></div>
          </div>
          <div className="card p-7">
            <h2 className="text-[19px] font-bold">Busiest doctors</h2>
            <div className="mt-5 space-y-4">
              {s.topDoctors.map((d, i) => (
                <div key={d.name} className="flex items-center gap-3">
                  <span className="w-5 font-display text-lg italic text-accent">{i + 1}</span>
                  <div className="flex-1"><div className="text-[14.5px] font-semibold">{d.name}</div><div className="text-xs text-muted">{d.specialization}</div></div>
                  <span className="text-sm font-bold tabular-nums">{d.bookings}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </>)}
      <div className="card mt-5 overflow-hidden">
        <div className="flex items-center justify-between px-7 py-5"><h2 className="text-[19px] font-bold">Latest appointments</h2><Link to="/app/appointments" className="btn-ghost btn-sm">View all <ArrowRight size={14} /></Link></div>
        <AppointmentsTable rows={recent.data?.appointments} loading={recent.loading} />
      </div>
    </div>
  );
}

function AppointmentsTable({ rows, loading, onAction }) {
  if (loading) return <div className="p-7"><Spinner /></div>;
  if (!rows?.length) return <p className="px-7 pb-8 text-sm text-muted">No appointments found.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-[14px]">
        <thead className="bg-canvas"><tr className="eyebrow text-muted">{['Patient', 'Doctor', 'Date & time', 'Status', ''].map((h) => <th key={h} className="px-7 py-3 font-bold">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a.id} className="border-t border-line">
              <td className="px-7 py-4"><div className="font-semibold">{a.patient_name}</div><div className="text-xs text-muted">{a.patient_email}</div></td>
              <td className="px-7 py-4"><div className="flex items-center gap-3"><Photo src={a.doctor_photo} name={a.doctor_name} alt="" rounded="rounded-full" className="h-8 w-8" monoSize={12} /><div><div>{a.doctor_name}</div><div className="text-xs text-muted">{a.specialization}</div></div></div></td>
              <td className="px-7 py-4 tabular-nums text-muted">{fmtDateTime(a.start_at)}</td>
              <td className="px-7 py-4"><StatusBadge status={a.status} /></td>
              <td className="px-7 py-4 text-right">{onAction && <RowMenu a={a} onAction={onAction} />}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RowMenu({ a, onAction }) {
  const [open, setOpen] = useState(false);
  const started = new Date(a.start_at) <= new Date();
  const items = [
    a.status === 'BOOKED' && ['cancel', 'Cancel booking'],
    a.status === 'BOOKED' && started && ['COMPLETED', 'Mark completed'],
    a.status === 'BOOKED' && started && ['NO_SHOW', 'Mark no-show'],
  ].filter(Boolean);
  if (!items.length) return <span className="text-xs text-muted">—</span>;
  return (
    <div className="relative inline-block">
      <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-canvas" onClick={() => setOpen(!open)} aria-label="Actions"><MoreHorizontal size={18} /></button>
      {open && (<>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-2xl border border-line bg-surface py-1 text-left shadow-lift">
          {items.map(([k, l]) => <button key={k} onClick={() => { setOpen(false); onAction(a, k); }} className={`block w-full px-4 py-2.5 text-left text-[13.5px] hover:bg-canvas ${k === 'cancel' ? 'text-accent' : ''}`}>{l}</button>)}
        </div>
      </>)}
    </div>
  );
}

export function AdminAppointments() {
  const toast = useToast();
  const [f, setF] = useState({ status: '', search: '', doctorId: '', page: 1 });
  const qs = new URLSearchParams(Object.entries({ ...f, pageSize: 15 }).filter(([, v]) => v !== '')).toString();
  const { data, loading, error, reload } = useApi(`/admin/appointments?${qs}`);
  const docs = useApi('/doctors');
  const [cancel, setCancel] = useState(null);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  async function onAction(a, k) {
    if (k === 'cancel') return setCancel(a);
    try { await api(`/appointments/${a.id}/status`, { method: 'PATCH', body: { status: k } }); toast('Status updated.'); reload(); } catch (e) { toast(e.message, 'error'); }
  }
  return (
    <div>
      <PageHead eyebrow="Admin console" title="All appointments" sub={data ? `${data.total} total` : ''} action={<Link to="/app/book" className="btn-dark"><Plus size={16} /> New appointment</Link>} />
      <div className="mb-5 flex flex-col gap-3 lg:flex-row">
        <label className="relative flex-1"><Search size={17} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /><input className="input !rounded-full !pl-11" placeholder="Search patient or doctor" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value, page: 1 })} /></label>
        <select className="input !w-auto !rounded-full" value={f.doctorId} onChange={(e) => setF({ ...f, doctorId: e.target.value, page: 1 })} aria-label="Doctor"><option value="">All doctors</option>{docs.data?.doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {[['', 'All'], ['BOOKED', 'Booked'], ['COMPLETED', 'Completed'], ['CANCELLED', 'Cancelled'], ['NO_SHOW', 'No-show']].map(([v, l]) => (
            <button key={l} onClick={() => setF({ ...f, status: v, page: 1 })} className={`shrink-0 rounded-full px-4 py-2.5 text-[13px] font-semibold ${f.status === v ? 'bg-pine text-canvas' : 'bg-surface ring-1 ring-line'}`}>{l}</button>
          ))}
        </div>
      </div>
      <ErrorNote error={error} onRetry={reload} />
      <div className="card overflow-hidden"><AppointmentsTable rows={data?.appointments} loading={loading} onAction={onAction} /></div>
      {pages > 1 && (
        <div className="mt-5 flex items-center justify-end gap-3 text-sm">
          <span className="text-muted">Page {f.page} of {pages}</span>
          <button className="btn-secondary btn-sm" disabled={f.page <= 1} onClick={() => setF({ ...f, page: f.page - 1 })}><ChevronLeft size={15} /></button>
          <button className="btn-secondary btn-sm" disabled={f.page >= pages} onClick={() => setF({ ...f, page: f.page + 1 })}><ChevronRight size={15} /></button>
        </div>
      )}
      <ConfirmModal open={!!cancel} onClose={() => setCancel(null)} danger confirmLabel="Cancel booking" title="Cancel this booking?"
        body={cancel && `${cancel.patient_name}’s visit with ${cancel.doctor_name} on ${fmtDateTime(cancel.start_at)} will be cancelled and the patient notified.`}
        onConfirm={async () => { try { await api(`/appointments/${cancel.id}/cancel`, { method: 'PATCH' }); toast('Booking cancelled.'); reload(); } catch (e) { toast(e.message, 'error'); } setCancel(null); }} />
    </div>
  );
}

export function AdminDoctors() {
  const toast = useToast();
  const { data, loading, reload } = useApi('/doctors');
  const [adding, setAdding] = useState(false);
  const [manage, setManage] = useState(null);
  const [tab, setTab] = useState('hours');
  const blank = { name: '', email: '', password: '', specialization: '', fee: 2500, experience_years: 5, bio: '' };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  async function create(e) {
    e.preventDefault(); setBusy(true);
    try { await api('/admin/doctors', { method: 'POST', body: { ...form, name: form.name.startsWith('Dr') ? form.name : `Dr. ${form.name}` } }); toast('Doctor added with default Mon–Sat hours.'); setAdding(false); setForm(blank); reload(); }
    catch (e2) { toast(e2.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div>
      <PageHead eyebrow="Admin console" title="Doctors" sub="Onboard doctors and manage their schedules." action={<button className="btn-dark" onClick={() => setAdding(true)}><UserPlus size={16} /> Add doctor</button>} />
      {loading && <Spinner />}
      <div className="grid gap-4 md:grid-cols-2">
        {data?.doctors.map((d) => (
          <div key={d.id} className="card flex items-center gap-5 p-4">
            <Photo src={d.photo} name={d.name} alt={d.name} rounded="rounded-[18px]" className="h-24 w-24 shrink-0" monoSize={30} />
            <div className="min-w-0 flex-1">
              <div className="eyebrow text-accent">{d.specialization}</div>
              <div className="mt-1 truncate font-display text-[22px]">{d.name}</div>
              <div className="text-[13px] text-muted">{money(d.fee)} · {d.slot_minutes} min slots · {d.nextAvailable ? `next ${fmtTime(d.nextAvailable)}` : 'fully booked'}</div>
            </div>
            <button className="btn-secondary btn-sm shrink-0" onClick={() => { setManage(d); setTab('hours'); }}><CalendarCog size={15} /> Schedule</button>
          </div>
        ))}
      </div>

      <Modal open={adding} onClose={() => setAdding(false)} title="Add a doctor">
        <form onSubmit={create} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2"><label className="label">Full name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Dr. Full Name" /></div>
          <div><label className="label">Email (login)</label><input type="email" required className="input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className="label">Temporary password</label><input className="input" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></div>
          <div><label className="label">Specialty</label><input className="input" required value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} placeholder="e.g. ENT" /></div>
          <div><label className="label">Fee (PKR)</label><input type="number" className="input" value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></div>
          <div className="sm:col-span-2"><label className="label">Short bio</label><textarea rows={3} className="input" value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
          <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" className="btn-secondary" onClick={() => setAdding(false)}>Cancel</button><button className="btn-dark" disabled={busy}>{busy ? 'Adding…' : 'Add doctor'}</button></div>
        </form>
      </Modal>

      <Modal open={!!manage} onClose={() => setManage(null)} title={manage?.name || ''} wide>
        <div className="mb-6 inline-flex rounded-full bg-canvas p-1">
          {[['hours', 'Working hours'], ['leave', 'Leave']].map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`rounded-full px-5 py-2 text-[13.5px] font-semibold ${tab === k ? 'bg-pine text-canvas' : 'text-muted'}`}>{l}</button>)}
        </div>
        {manage && (tab === 'hours' ? <HoursEditor compact base={`/admin/doctors/${manage.id}`} /> : <LeaveManager compact base={`/admin/doctors/${manage.id}`} />)}
      </Modal>
    </div>
  );
}

export function AdminUsers() {
  const toast = useToast();
  const [role, setRole] = useState('');
  const { data, loading, reload } = useApi(`/admin/users${role ? `?role=${role}` : ''}`);
  async function toggle(u) {
    try { await api(`/admin/users/${u.id}`, { method: 'PATCH', body: { is_active: !u.is_active } }); toast(u.is_active ? `${u.name} disabled.` : `${u.name} re-activated.`); reload(); }
    catch (e) { toast(e.message, 'error'); }
  }
  return (
    <div>
      <PageHead eyebrow="Admin console" title="Users" sub="Disable an account to block sign-in without deleting history." />
      <div className="mb-5 flex gap-2">{[['', 'Everyone'], ['PATIENT', 'Patients'], ['DOCTOR', 'Doctors'], ['ADMIN', 'Admins']].map(([v, l]) => <button key={l} onClick={() => setRole(v)} className={`rounded-full px-4 py-2.5 text-[13px] font-semibold ${role === v ? 'bg-pine text-canvas' : 'bg-surface ring-1 ring-line'}`}>{l}</button>)}</div>
      <div className="card overflow-x-auto">
        {loading ? <div className="p-7"><Spinner /></div> : (
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead className="bg-canvas"><tr className="eyebrow text-muted">{['Name', 'Role', 'Phone', 'Bookings', 'Status', ''].map((h) => <th key={h} className="px-6 py-3">{h}</th>)}</tr></thead>
            <tbody>
              {data?.users.map((u) => (
                <tr key={u.id} className="border-t border-line">
                  <td className="px-6 py-4"><div className="font-semibold">{u.name}</div><div className="text-xs text-muted">{u.email}</div></td>
                  <td className="px-6 py-4"><span className="chip bg-canvas">{u.role.toLowerCase()}</span></td>
                  <td className="px-6 py-4 text-muted">{u.phone || '—'}</td>
                  <td className="px-6 py-4 tabular-nums">{u.role === 'PATIENT' ? u.bookings : '—'}</td>
                  <td className="px-6 py-4">{u.is_active ? <span className="chip bg-mint text-pine">Active</span> : <span className="chip bg-accent-soft text-accent">Disabled</span>}</td>
                  <td className="px-6 py-4 text-right">{u.role !== 'ADMIN' && <button className="btn-ghost btn-sm" onClick={() => toggle(u)}>{u.is_active ? 'Disable' : 'Enable'}</button>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export function AdminBook() {
  const toast = useToast();
  const patients = useApi('/admin/users?role=PATIENT');
  const docs = useApi('/doctors');
  const [patientId, setPatientId] = useState('');
  const [q, setQ] = useState('');
  const [doctorId, setDoctorId] = useState('');
  const [slot, setSlot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [k, setK] = useState(0);
  const doc = useApi(doctorId ? `/doctors/${doctorId}` : null);
  const filtered = useMemo(() => (patients.data?.users || []).filter((u) => u.is_active && (`${u.name} ${u.email}`).toLowerCase().includes(q.toLowerCase())).slice(0, 8), [patients.data, q]);
  const patient = patients.data?.users.find((u) => String(u.id) === String(patientId));

  async function book() {
    setBusy(true);
    try { await api('/appointments', { method: 'POST', body: { doctorId: Number(doctorId), patientId: Number(patientId), start: slot.start } }); toast(`Booked for ${patient.name}. Confirmation sent.`); setSlot(null); setK(k + 1); }
    catch (e) { toast(e.message, 'error'); if (e.status === 409) { setSlot(null); setK(k + 1); } }
    finally { setBusy(false); }
  }
  return (
    <div>
      <PageHead eyebrow="Front desk" title="Book for a patient" sub="Walk-ins and phone bookings use the same live slots — no double bookings." />
      <div className="grid items-start gap-5 lg:grid-cols-[360px_1fr]">
        <div className="card space-y-6 p-6">
          <div>
            <div className="label">1 · Patient</div>
            {patient ? (
              <div className="flex items-center justify-between rounded-2xl bg-mint px-4 py-3"><div><div className="font-semibold">{patient.name}</div><div className="text-xs text-muted">{patient.email}</div></div><button className="text-sm font-semibold text-pine underline" onClick={() => setPatientId('')}>Change</button></div>
            ) : (<>
              <input className="input" placeholder="Search patients" value={q} onChange={(e) => setQ(e.target.value)} />
              <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                {filtered.map((u) => <button key={u.id} onClick={() => setPatientId(u.id)} className="block w-full rounded-xl px-3 py-2 text-left text-sm hover:bg-canvas"><b>{u.name}</b> <span className="text-muted">· {u.email}</span></button>)}
              </div>
            </>)}
          </div>
          <div>
            <div className="label">2 · Doctor</div>
            <select className="input" value={doctorId} onChange={(e) => { setDoctorId(e.target.value); setSlot(null); }}>
              <option value="">Choose a doctor</option>
              {docs.data?.doctors.map((d) => <option key={d.id} value={d.id}>{d.name} — {d.specialization}</option>)}
            </select>
          </div>
        </div>
        <div className="card p-6 sm:p-8">
          <div className="label">3 · Date & time</div>
          {!doctorId ? <Empty title="Pick a doctor first" body="Their live availability will appear here." /> : !doc.data ? <Spinner /> : (
            <>
              <SlotPicker key={`${doctorId}-${k}`} doctorId={Number(doctorId)} availability={doc.data.doctor.availability} value={slot} onChange={setSlot} days={14} />
              <div className="mt-8 flex flex-col justify-between gap-4 border-t border-line pt-6 sm:flex-row sm:items-center">
                <span className="text-[15px] font-semibold">{slot ? `${fmtLongDate(slot.start)} · ${fmtTime(slot.start)}` : 'Select a slot'}</span>
                <button className="btn-primary" disabled={!slot || !patientId || busy} onClick={book}>{busy ? 'Booking…' : 'Confirm booking'}</button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
