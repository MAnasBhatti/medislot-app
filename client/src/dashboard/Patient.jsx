import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarPlus, CalendarDays, Clock, MapPin, RotateCcw, XCircle, ArrowRight } from 'lucide-react';
import { api, fmtLongDate, fmtTime, fmtDateTime, money, relativeDay } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { useApi, Photo, StatusBadge, Empty, Spinner, ErrorNote } from '../components/ui';
import { PageHead } from './AppShell';
import { RescheduleModal, ConfirmModal } from './shared';

export default function PatientHome() {
  const { user } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState('upcoming');
  const up = useApi('/appointments/me?scope=upcoming');
  const past = useApi('/appointments/me?scope=past');
  const [resched, setResched] = useState(null);
  const [cancel, setCancel] = useState(null);
  const reload = () => { up.reload(); past.reload(); };

  const next = up.data?.appointments?.[0];
  const list = tab === 'upcoming' ? up.data?.appointments : past.data?.appointments;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Karachi' }).format(new Date()));
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

  async function doCancel() {
    try { await api(`/appointments/${cancel.id}/cancel`, { method: 'PATCH' }); toast('Appointment cancelled.'); setCancel(null); reload(); }
    catch (e) { toast(e.message, 'error'); setCancel(null); }
  }

  return (
    <div>
      <PageHead eyebrow={fmtLongDate(new Date().toISOString())} title={<>{greet}, <em className="italic">{user.name.split(' ')[0]}.</em></>}
        action={<Link to="/doctors" className="btn-primary"><CalendarPlus size={17} /> Book appointment</Link>} />

      {up.loading ? <Spinner /> : next ? (
        <div className="relative overflow-hidden rounded-[32px] bg-pine p-7 text-canvas sm:p-9">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-pine-700" aria-hidden />
          <div className="relative flex flex-col gap-7 md:flex-row md:items-center">
            <Photo src={next.doctor_photo} name={next.doctor_name} alt={next.doctor_name} rounded="rounded-[22px]" className="h-28 w-28 shrink-0" monoSize={38} />
            <div className="flex-1">
              <div className="eyebrow text-mint">Next appointment · {relativeDay(next.start_at)}</div>
              <div className="mt-2 font-display text-[clamp(1.8rem,3.5vw,2.5rem)] leading-tight">{fmtLongDate(next.start_at)}, {fmtTime(next.start_at)}</div>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[14.5px] text-canvas/75">
                <span>{next.doctor_name} · {next.specialization}</span>
                <span className="inline-flex items-center gap-1.5"><MapPin size={14} /> MediSlot Clinic, Blue Area</span>
              </div>
            </div>
            <div className="flex gap-2">
              <button className="btn btn-sm border border-white/20 text-canvas hover:bg-white/10" onClick={() => setResched(next)}><RotateCcw size={15} /> Reschedule</button>
              <button className="btn btn-sm bg-canvas text-pine hover:bg-white" onClick={() => setCancel(next)}>Cancel</button>
            </div>
          </div>
        </div>
      ) : (
        <Empty icon={CalendarDays} title="No upcoming visits" body="Find a specialist and book a time that suits you — it takes under a minute." action={<Link to="/doctors" className="btn-primary">Find a doctor <ArrowRight size={16} /></Link>} />
      )}

      <div className="mt-12 flex items-center justify-between">
        <div className="inline-flex rounded-full bg-surface p-1 ring-1 ring-line" role="tablist">
          {[['upcoming', `Upcoming (${up.data?.appointments.length ?? 0})`], ['past', 'History']].map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-5 py-2 text-[13.5px] font-semibold transition ${tab === k ? 'bg-pine text-canvas' : 'text-muted hover:text-ink'}`}>{l}</button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <ErrorNote error={up.error || past.error} onRetry={reload} />
        {list?.length === 0 && <p className="py-10 text-center text-sm text-muted">{tab === 'upcoming' ? 'Nothing scheduled yet.' : 'Past and cancelled visits will appear here.'}</p>}
        {list?.map((a) => (
          <div key={a.id} className="card flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5">
            <Photo src={a.doctor_photo} name={a.doctor_name} alt={a.doctor_name} rounded="rounded-2xl" className="h-16 w-16 shrink-0" monoSize={22} />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2"><span className="font-display text-[21px] leading-tight">{a.doctor_name}</span><StatusBadge status={a.status} /></div>
              <div className="mt-1 flex flex-wrap gap-x-4 text-[13.5px] text-muted">
                <span className="inline-flex items-center gap-1.5"><Clock size={13} />{fmtDateTime(a.start_at)}</span>
                <span>{a.specialization}</span><span>{money(a.fee)}</span>
              </div>
              {a.notes && <p className="mt-2 rounded-xl bg-canvas px-3 py-2 text-[13px] text-ink/80"><b>Doctor’s note:</b> {a.notes}</p>}
            </div>
            {a.status === 'BOOKED' && new Date(a.start_at) > new Date() && (
              <div className="flex gap-2">
                <button className="btn-secondary btn-sm" onClick={() => setResched(a)}><RotateCcw size={14} /> Reschedule</button>
                <button className="btn-ghost btn-sm text-accent" onClick={() => setCancel(a)}><XCircle size={14} /> Cancel</button>
              </div>
            )}
            {a.status !== 'BOOKED' && <Link to={`/doctors/${a.doctor_id}`} className="btn-secondary btn-sm">Book again</Link>}
          </div>
        ))}
      </div>

      <RescheduleModal appt={resched} onClose={() => setResched(null)} onDone={() => { setResched(null); reload(); }} />
      <ConfirmModal open={!!cancel} onClose={() => setCancel(null)} danger confirmLabel="Yes, cancel it" title="Cancel this appointment?"
        body={cancel && `Your visit with ${cancel.doctor_name} on ${fmtDateTime(cancel.start_at)} will be released for other patients. Cancellations are allowed up to 2 hours before.`}
        onConfirm={doCancel} />
    </div>
  );
}
