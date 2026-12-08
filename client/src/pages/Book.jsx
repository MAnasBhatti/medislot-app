import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Star, Clock, Wallet, Award, CheckCircle2, CalendarCheck, BellRing } from 'lucide-react';
import { PublicLayout } from '../components/layout';
import { Photo, useApi, Spinner, ErrorNote } from '../components/ui';
import SlotPicker from '../components/SlotPicker';
import { api, fmtLongDate, fmtTime, money } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function Book() {
  const { id } = useParams();
  const { user } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const { data, loading, error } = useApi(`/doctors/${id}`);
  const [slot, setSlot] = useState(null);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(null);
  const [pickerKey, setPickerKey] = useState(0);

  useEffect(() => { window.scrollTo(0, 0); }, []);

  // Restore a slot chosen before being sent to sign in
  useEffect(() => {
    const pending = sessionStorage.getItem('medislot_pending');
    if (pending) { const p = JSON.parse(pending); if (String(p.doctorId) === String(id)) { setSlot(p.slot); setReason(p.reason || ''); } sessionStorage.removeItem('medislot_pending'); }
  }, [id]);

  const d = data?.doctor;

  async function confirm() {
    if (!user) {
      sessionStorage.setItem('medislot_pending', JSON.stringify({ doctorId: id, slot, reason }));
      nav(`/login?next=/doctors/${id}`);
      return;
    }
    if (user.role !== 'PATIENT') { toast('Bookings are made from a patient account. Admins can book from the console.', 'error'); return; }
    setSaving(true);
    try {
      const r = await api('/appointments', { method: 'POST', body: { doctorId: Number(id), start: slot.start, reason: reason || undefined } });
      setDone(r.appointment);
    } catch (e) {
      toast(e.message, 'error');
      if (e.status === 409) { setSlot(null); setPickerKey((k) => k + 1); }
    } finally { setSaving(false); }
  }

  if (loading) return <PublicLayout><div className="grid h-[60vh] place-items-center"><Spinner /></div></PublicLayout>;
  if (error || !d) return <PublicLayout><div className="container-x py-20"><ErrorNote error={error || { message: 'Doctor not found.' }} /></div></PublicLayout>;

  if (done) {
    return (
      <PublicLayout>
        <section className="container-x grid min-h-[70vh] place-items-center py-16">
          <div className="card w-full max-w-xl animate-rise p-8 text-center sm:p-12">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-mint text-pine"><CheckCircle2 size={30} /></div>
            <div className="eyebrow mt-6 text-accent">Booking confirmed</div>
            <h1 className="display-l mt-3 text-[40px]">See you {fmtLongDate(done.start_at).split(',')[0]}.</h1>
            <div className="mt-8 rounded-3xl bg-canvas p-6 text-left">
              <div className="flex items-center gap-4">
                <Photo src={d.photo} name={d.name} alt={d.name} rounded="rounded-2xl" className="h-16 w-16" monoSize={22} />
                <div><div className="font-display text-[22px]">{d.name}</div><div className="text-sm text-muted">{d.specialization}</div></div>
              </div>
              <div className="mt-5 grid gap-3 border-t border-line pt-5 text-[15px] sm:grid-cols-2">
                <div className="flex items-center gap-2"><CalendarCheck size={17} className="text-accent" />{fmtLongDate(done.start_at)}</div>
                <div className="flex items-center gap-2"><Clock size={17} className="text-accent" />{fmtTime(done.start_at)} – {fmtTime(done.end_at)}</div>
              </div>
            </div>
            <p className="mt-6 flex items-center justify-center gap-2 text-sm text-muted"><BellRing size={15} /> We’ll remind you 24 hours and 1 hour before.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to="/app" className="btn-dark">View my appointments</Link>
              <Link to="/doctors" className="btn-secondary">Book another</Link>
            </div>
          </div>
        </section>
      </PublicLayout>
    );
  }

  return (
    <PublicLayout>
      <section className="container-x pb-24 pt-4">
        <Link to="/doctors" className="inline-flex items-center gap-2 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft size={16} /> All doctors</Link>
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[400px_1fr] lg:gap-8">
          <aside className="card p-3 pb-6 lg:sticky lg:top-28">
            <Photo src={d.photo} name={d.name} alt={`Portrait of ${d.name}`} className="aspect-[1/1.02] w-full" rounded="rounded-[20px]" />
            <div className="px-4 pt-5">
              <div className="eyebrow text-accent">{d.specialization}</div>
              <h1 className="mt-2 font-display text-[34px] leading-tight tracking-tight">{d.name}</h1>
              <p className="mt-3 text-[15px] leading-relaxed text-muted">{d.bio}</p>
              <div className="mt-5 grid grid-cols-3 gap-2">
                {[[Award, `${d.experience_years} yrs`, 'Experience'], [Star, Number(d.rating).toFixed(1), 'Rating'], [Wallet, money(d.fee), 'Fee']].map(([I, a, b]) => (
                  <div key={b} className="rounded-2xl bg-canvas px-3 py-3"><I size={15} className="text-accent" /><div className="mt-1.5 text-[15px] font-bold leading-tight">{a}</div><div className="text-xs text-muted">{b}</div></div>
                ))}
              </div>
              <div className="mt-5 border-t border-line pt-5">
                <div className="eyebrow mb-3 text-muted">Weekly hours</div>
                <div className="space-y-1.5 text-[13.5px]">
                  {[1, 2, 3, 4, 5, 6, 0].map((dow) => {
                    const blocks = d.availability.filter((a) => a.day_of_week === dow);
                    return <div key={dow} className="flex justify-between"><span className="text-muted">{DAYS[dow]}</span><span className="font-medium tabular-nums">{blocks.length ? blocks.map((b) => `${b.start_time.slice(0, 5)}–${b.end_time.slice(0, 5)}`).join(', ') : 'Closed'}</span></div>;
                  })}
                </div>
              </div>
            </div>
          </aside>

          <div className="card p-6 sm:p-10">
            <div className="eyebrow text-muted">Step {slot ? 2 : 1} of 2</div>
            <h2 className="display-l mt-2 text-[34px]">Choose a date & time</h2>
            <div className="mt-8"><SlotPicker key={pickerKey} doctorId={d.id} availability={d.availability} value={slot} onChange={setSlot} /></div>

            <div className={`mt-8 transition-all ${slot ? 'opacity-100' : 'pointer-events-none opacity-40'}`}>
              <label className="label" htmlFor="reason">Reason for visit <span className="font-normal text-muted">(optional)</span></label>
              <textarea id="reason" rows={2} maxLength={500} className="input resize-none" placeholder="e.g. Follow-up on blood pressure" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>

            <div className="mt-8 flex flex-col justify-between gap-5 border-t border-line pt-6 sm:flex-row sm:items-center">
              <div>
                {slot ? (<>
                  <div className="text-[20px] font-bold tracking-tight">{fmtLongDate(slot.start)} · {fmtTime(slot.start)}</div>
                  <div className="text-sm text-muted">{d.slot_minutes} min consultation · {money(d.fee)} at clinic</div>
                </>) : <div className="text-[15px] text-muted">Select an open time to continue.</div>}
              </div>
              <button className="btn-primary !px-7 !py-4" disabled={!slot || saving} onClick={confirm}>
                {saving ? 'Booking…' : user ? 'Confirm booking' : 'Sign in to book'} <ArrowRight size={17} />
              </button>
            </div>
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
