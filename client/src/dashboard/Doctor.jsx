import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, Trash2, CheckCircle2, UserX, StickyNote, Plane, CalendarOff, Phone } from 'lucide-react';
import { api, clinicDate, fmtLongDate, fmtTime, fmtDate } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useApi, StatusBadge, Empty, Spinner, Modal } from '../components/ui';
import { PageHead } from './AppShell';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const shift = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

export function DoctorToday() {
  const { user } = useAuth();
  const toast = useToast();
  const [date, setDate] = useState(clinicDate(0));
  const { data, loading, reload } = useApi(`/doctor/appointments?date=${date}`);
  const [noteFor, setNoteFor] = useState(null);
  const [note, setNote] = useState('');
  const list = data?.appointments || [];
  const active = list.filter((a) => a.status !== 'CANCELLED');

  async function setStatus(a, status, notes) {
    try { await api(`/appointments/${a.id}/status`, { method: 'PATCH', body: { status, notes } }); toast(status === 'COMPLETED' ? 'Marked as completed.' : status === 'NO_SHOW' ? 'Marked as no-show.' : 'Saved.'); reload(); }
    catch (e) { toast(e.message, 'error'); }
  }

  return (
    <div>
      <PageHead eyebrow="Doctor portal" title={<>Hello, <em className="italic">{user.name.replace(/^Dr\.\s*/, 'Dr. ').split(' ').slice(0, 2).join(' ')}.</em></>} sub={`${active.length} patient${active.length === 1 ? '' : 's'} on ${date === clinicDate(0) ? 'today’s' : 'this day’s'} list.`} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full bg-surface p-1 ring-1 ring-line">
          <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-canvas" onClick={() => setDate(shift(date, -1))} aria-label="Previous day"><ChevronLeft size={17} /></button>
          <span className="min-w-[190px] px-2 text-center text-[14px] font-semibold">{fmtLongDate(`${date}T12:00:00+05:00`)}</span>
          <button className="grid h-9 w-9 place-items-center rounded-full hover:bg-canvas" onClick={() => setDate(shift(date, 1))} aria-label="Next day"><ChevronRight size={17} /></button>
        </div>
        {date !== clinicDate(0) && <button className="btn-ghost btn-sm" onClick={() => setDate(clinicDate(0))}>Back to today</button>}
        <input type="date" className="input !w-auto !py-2" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label="Pick a date" />
      </div>

      {loading ? <Spinner /> : list.length === 0 ? (
        <Empty icon={CalendarOff} title="No appointments" body="Nothing booked for this day yet. Patients can book any open slot in your working hours." />
      ) : (
        <ol className="relative space-y-3 before:absolute before:bottom-6 before:left-[52px] before:top-6 before:hidden before:w-px before:bg-line sm:before:block">
          {list.map((a) => {
            const started = new Date(a.start_at) <= new Date();
            return (
              <li key={a.id} className={`card relative flex flex-col gap-4 p-5 sm:flex-row sm:items-center ${a.status === 'CANCELLED' ? 'opacity-55' : ''}`}>
                <div className="w-[72px] shrink-0 font-display text-[22px] tabular-nums leading-none">{fmtTime(a.start_at).replace(' ', ' ')}</div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2"><span className="text-[17px] font-bold">{a.patient_name}</span><StatusBadge status={a.status} /></div>
                  <div className="mt-1 flex flex-wrap gap-x-4 text-[13.5px] text-muted">
                    {a.reason && <span>“{a.reason}”</span>}
                    {a.patient_phone && <span className="inline-flex items-center gap-1"><Phone size={12} />{a.patient_phone}</span>}
                  </div>
                  {a.notes && <p className="mt-2 rounded-xl bg-canvas px-3 py-2 text-[13px]"><b>Notes:</b> {a.notes}</p>}
                </div>
                {a.status !== 'CANCELLED' && (
                  <div className="flex flex-wrap gap-2">
                    <button className="btn-secondary btn-sm" onClick={() => { setNoteFor(a); setNote(a.notes || ''); }}><StickyNote size={14} /> Notes</button>
                    {a.status === 'BOOKED' && (<>
                      <button className="btn-dark btn-sm" disabled={!started} title={started ? '' : 'Available once the visit starts'} onClick={() => setStatus(a, 'COMPLETED')}><CheckCircle2 size={14} /> Done</button>
                      <button className="btn-ghost btn-sm text-accent" disabled={!started} onClick={() => setStatus(a, 'NO_SHOW')}><UserX size={14} /> No-show</button>
                    </>)}
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <Modal open={!!noteFor} onClose={() => setNoteFor(null)} title={`Visit notes · ${noteFor?.patient_name || ''}`}>
        <textarea rows={5} className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Diagnosis, advice, follow-up…" />
        <p className="mt-2 text-xs text-muted">The patient sees these notes in their booking history.</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-secondary" onClick={() => setNoteFor(null)}>Close</button>
          <button className="btn-dark" onClick={async () => { await setStatus(noteFor, noteFor.status, note); setNoteFor(null); }}>Save notes</button>
        </div>
      </Modal>
    </div>
  );
}

/** Weekly hours editor; base = '/doctor' or '/admin/doctors/:id' */
export function HoursEditor({ base = '/doctor', compact = false }) {
  const toast = useToast();
  const { data, loading } = useApi(`${base}/availability`);
  const [blocks, setBlocks] = useState([]);
  const [slotMinutes, setSlotMinutes] = useState(30);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) { setBlocks(data.availability.map(({ day_of_week, start_time, end_time }) => ({ day_of_week, start_time, end_time }))); setSlotMinutes(data.slotMinutes || 30); } }, [data]);

  const update = (i, k, v) => setBlocks(blocks.map((b, j) => (j === i ? { ...b, [k]: v } : b)));
  const add = (day) => setBlocks([...blocks, { day_of_week: day, start_time: '09:00', end_time: '13:00' }]);
  const remove = (i) => setBlocks(blocks.filter((_, j) => j !== i));
  async function save() {
    setBusy(true);
    try { await api(`${base}/availability`, { method: 'PUT', body: { blocks, slotMinutes: Number(slotMinutes) } }); toast('Working hours saved. Existing bookings are kept.'); }
    catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  }
  if (loading) return <Spinner />;
  return (
    <div>
      {!compact && <PageHead eyebrow="Schedule" title="Working hours" sub="Patients can book any slot inside these hours, in Pakistan time. Changing hours never removes existing bookings." />}
      <div className="card divide-y divide-line">
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:px-7">
          <span className="font-semibold">Slot length</span>
          <select className="input !w-auto !py-2" value={slotMinutes} onChange={(e) => setSlotMinutes(e.target.value)}>
            {[15, 20, 30, 45, 60].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </div>
        {[1, 2, 3, 4, 5, 6, 0].map((day) => {
          const rows = blocks.map((b, i) => [b, i]).filter(([b]) => b.day_of_week === day);
          return (
            <div key={day} className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:px-7">
              <div className="w-32 shrink-0 pt-2 font-semibold">{DAYS[day]}</div>
              <div className="flex flex-1 flex-col gap-2">
                {rows.length === 0 && <span className="pt-2 text-sm text-muted">Closed</span>}
                {rows.map(([b, i]) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="time" className="input !w-auto !py-2" value={b.start_time} onChange={(e) => update(i, 'start_time', e.target.value)} aria-label="Start" />
                    <span className="text-muted">–</span>
                    <input type="time" className="input !w-auto !py-2" value={b.end_time} onChange={(e) => update(i, 'end_time', e.target.value)} aria-label="End" />
                    <button className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-accent-soft hover:text-accent" onClick={() => remove(i)} aria-label="Remove block"><Trash2 size={16} /></button>
                  </div>
                ))}
              </div>
              <button className="btn-ghost btn-sm self-start" onClick={() => add(day)}><Plus size={15} /> Add hours</button>
            </div>
          );
        })}
      </div>
      <div className="mt-6 flex justify-end"><button className="btn-dark" disabled={busy} onClick={save}>{busy ? 'Saving…' : 'Save working hours'}</button></div>
    </div>
  );
}

export function LeaveManager({ base = '/doctor', compact = false }) {
  const toast = useToast();
  const { data, loading, reload } = useApi(`${base}/time-off`);
  const [form, setForm] = useState({ from: clinicDate(1), to: clinicDate(1), reason: '' });
  const [busy, setBusy] = useState(false);
  async function add(e) {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api(`${base}/time-off`, { method: 'POST', body: form });
      toast(r.affectedBookings ? `Leave added. Note: ${r.affectedBookings} existing booking(s) fall in this period — please contact those patients.` : 'Leave added. Those days are now closed for booking.', r.affectedBookings ? 'error' : 'success');
      reload();
    } catch (e2) { toast(e2.message, 'error'); } finally { setBusy(false); }
  }
  async function del(id) { await api(`${base}/time-off/${id}`, { method: 'DELETE' }); toast('Leave removed.'); reload(); }
  return (
    <div>
      {!compact && <PageHead eyebrow="Schedule" title="Leave & time off" sub="Block whole days — no new slots are offered while you’re away." />}
      <form onSubmit={add} className="card grid gap-4 p-6 sm:grid-cols-[1fr_1fr_1.4fr_auto] sm:items-end">
        <div><label className="label">From</label><input type="date" className="input" min={clinicDate(0)} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value, to: e.target.value > form.to ? e.target.value : form.to })} /></div>
        <div><label className="label">To</label><input type="date" className="input" min={form.from} value={form.to} onChange={(e) => setForm({ ...form, to: e.target.value })} /></div>
        <div><label className="label">Reason</label><input className="input" placeholder="Conference, vacation…" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} /></div>
        <button className="btn-dark" disabled={busy}><Plus size={16} /> Add leave</button>
      </form>
      <div className="mt-6 space-y-3">
        {loading && <Spinner />}
        {data?.timeOff.length === 0 && <Empty icon={Plane} title="No leave planned" body="Add time off above and those days disappear from the booking calendar." />}
        {data?.timeOff.map((t) => (
          <div key={t.id} className="card flex items-center gap-4 p-5">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent"><Plane size={18} /></div>
            <div className="flex-1"><div className="font-semibold">{fmtDate(t.start_at)} → {fmtDate(t.end_at)}</div><div className="text-sm text-muted">{t.reason || 'Time off'}</div></div>
            <button className="btn-ghost btn-sm text-accent" onClick={() => del(t.id)}><Trash2 size={14} /> Remove</button>
          </div>
        ))}
      </div>
    </div>
  );
}
