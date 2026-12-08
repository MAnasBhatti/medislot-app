import { useState } from 'react';
import { Bell, Mail, MessageSquare, CheckCheck } from 'lucide-react';
import { api, fmtDateTime, fmtLongDate, fmtTime } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useToast } from '../lib/toast';
import { Modal, useApi, Spinner, Empty } from '../components/ui';
import SlotPicker from '../components/SlotPicker';
import { PageHead } from './AppShell';

export function RescheduleModal({ appt, onClose, onDone }) {
  const toast = useToast();
  const doc = useApi(appt ? `/doctors/${appt.doctor_id}` : null);
  const [slot, setSlot] = useState(null);
  const [busy, setBusy] = useState(false);
  const [k, setK] = useState(0);
  async function save() {
    setBusy(true);
    try {
      await api(`/appointments/${appt.id}/reschedule`, { method: 'PATCH', body: { start: slot.start } });
      toast('Appointment rescheduled. Reminders updated.'); onDone();
    } catch (e) { toast(e.message, 'error'); if (e.status === 409) { setSlot(null); setK(k + 1); } }
    finally { setBusy(false); }
  }
  return (
    <Modal open={!!appt} onClose={onClose} title={`Reschedule with ${appt?.doctor_name || ''}`} wide>
      {!doc.data ? <div className="grid h-40 place-items-center"><Spinner /></div> : (
        <>
          <p className="-mt-3 mb-6 text-sm text-muted">Currently {appt && fmtDateTime(appt.start_at)}. Pick a new time below.</p>
          <SlotPicker key={k} doctorId={appt.doctor_id} availability={doc.data.doctor.availability} value={slot} onChange={setSlot} days={14} />
          <div className="mt-8 flex flex-col-reverse justify-end gap-3 border-t border-line pt-6 sm:flex-row sm:items-center">
            {slot && <span className="mr-auto text-[15px] font-semibold">{fmtLongDate(slot.start)} · {fmtTime(slot.start)}</span>}
            <button className="btn-secondary" onClick={onClose}>Keep current time</button>
            <button className="btn-primary" disabled={!slot || busy} onClick={save}>{busy ? 'Saving…' : 'Confirm new time'}</button>
          </div>
        </>
      )}
    </Modal>
  );
}

export function ConfirmModal({ open, title, body, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-[15px] leading-relaxed text-muted">{body}</p>
      <div className="mt-8 flex justify-end gap-3">
        <button className="btn-secondary" onClick={onClose}>Go back</button>
        <button className={danger ? 'btn-primary' : 'btn-dark'} disabled={busy} onClick={async () => { setBusy(true); try { await onConfirm(); } finally { setBusy(false); } }}>{busy ? 'Working…' : confirmLabel}</button>
      </div>
    </Modal>
  );
}

const CH = { EMAIL: Mail, SMS: MessageSquare, IN_APP: Bell };
export function Notifications() {
  const { data, loading, reload } = useApi('/me/notifications');
  async function markAll() { await api('/me/notifications/read', { method: 'POST' }); reload(); }
  return (
    <div>
      <PageHead eyebrow="Inbox" title="Notifications" sub="Confirmations and reminders — the same messages sent by email and SMS."
        action={data?.unread > 0 && <button className="btn-secondary btn-sm" onClick={markAll}><CheckCheck size={15} /> Mark all read</button>} />
      {loading && <Spinner />}
      {data && data.notifications.length === 0 && <Empty icon={Bell} title="All quiet" body="Booking confirmations and reminders will appear here." />}
      <div className="space-y-3">
        {data?.notifications.map((n) => {
          const I = CH[n.channel] || Bell;
          return (
            <div key={n.id} className={`card flex gap-4 p-5 ${!n.read_at ? 'ring-1 ring-accent/30' : ''}`}>
              <div className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${!n.read_at ? 'bg-accent-soft text-accent' : 'bg-canvas text-muted'}`}><I size={18} /></div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-semibold">{n.title}</span><span className="text-xs text-muted">{fmtDateTime(n.created_at)} · {n.channel === 'IN_APP' ? 'In-app' : n.channel === 'SMS' ? 'SMS' : 'Email'}</span></div>
                <p className="mt-1 text-sm leading-relaxed text-muted">{n.body}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function Profile() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [busy, setBusy] = useState(false);
  async function save(e) {
    e.preventDefault(); setBusy(true);
    try { const d = await api('/auth/me', { method: 'PATCH', body: form }); setUser(d.user); toast('Profile saved.'); }
    catch (e2) { toast(e2.message, 'error'); } finally { setBusy(false); }
  }
  return (
    <div>
      <PageHead eyebrow="Account" title="Your profile" />
      <form onSubmit={save} className="card max-w-xl space-y-5 p-8">
        <div><label className="label" htmlFor="n">Full name</label><input id="n" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
        <div><label className="label" htmlFor="e">Email</label><input id="e" className="input bg-canvas" value={user.email} disabled /></div>
        <div><label className="label" htmlFor="p">Phone <span className="font-normal text-muted">(used for SMS reminders)</span></label><input id="p" className="input" placeholder="+92 3xx xxxxxxx" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
        <button className="btn-dark" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
      </form>
    </div>
  );
}
