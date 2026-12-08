const router = require('express').Router();
const { z } = require('zod');
const { query, tx } = require('../db');
const { authenticate, requireRole, HttpError } = require('../auth');
const { h, parse, audit } = require('../util');
const { slotsFor } = require('../slots');
const { localDate, fmtLocal } = require('../time');
const { scheduleReminders, cancelReminders, notifyUser } = require('../notify');

const CANCEL_WINDOW_HOURS = Number(process.env.CANCEL_WINDOW_HOURS || 2);

const APPT_SELECT = `
  SELECT a.id, a.doctor_id, a.patient_id, a.start_at, a.end_at, a.status, a.reason, a.notes, a.created_at,
         du.name AS doctor_name, d.specialization, d.photo AS doctor_photo, d.fee,
         pu.name AS patient_name, pu.email AS patient_email, pu.phone AS patient_phone
    FROM appointments a
    JOIN doctors d  ON d.id = a.doctor_id
    JOIN users du   ON du.id = d.user_id
    JOIN users pu   ON pu.id = a.patient_id`;

/** Map Postgres exclusion-constraint violations to friendly 409s. */
function conflict(e) {
  if (e.code === '23P01') {
    if (e.constraint === 'no_patient_overlap') return new HttpError(409, 'You already have another appointment at this time.');
    return new HttpError(409, 'Sorry — this slot was just taken. Please choose another time.');
  }
  return e;
}

/** Validates that `start` is a currently-free generated slot for the doctor. */
async function assertBookable(client, doctorId, start, ignoreAppointmentId) {
  const date = localDate(start);
  const { doctor, slots } = await slotsFor(doctorId, date, client);
  if (!doctor) throw new HttpError(404, 'Doctor not found.');
  let slot = slots.find((s) => s.start === new Date(start).toISOString());
  if (!slot) throw new HttpError(400, 'That time is not one of the doctor’s available slots.');
  if (!slot.available && ignoreAppointmentId) {
    // When rescheduling, the patient's own current booking shouldn't block a neighbouring check
    const own = await client.query(`SELECT 1 FROM appointments WHERE id=$1 AND start_at=$2`, [ignoreAppointmentId, slot.start]);
    if (own.rowCount) slot = { ...slot, available: true };
  }
  if (!slot.available) throw new HttpError(409, 'Sorry — this slot was just taken. Please choose another time.');
  return { doctor, slot };
}

const loadAppt = async (id) => (await query(`${APPT_SELECT} WHERE a.id=$1`, [id])).rows[0];

function canAccess(user, appt) {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'PATIENT') return appt.patient_id === user.id;
  if (user.role === 'DOCTOR') return appt.doctor_id === user.doctor_id;
  return false;
}

router.use(authenticate);

// Book (patients for themselves; admins on behalf of a patient)
router.post('/', requireRole('PATIENT', 'ADMIN'), h(async (req, res) => {
  const body = parse(z.object({
    doctorId: z.coerce.number().int().positive(),
    start: z.string().datetime({ offset: true, message: 'start must be an ISO date-time' }),
    reason: z.string().trim().max(500).optional(),
    patientId: z.coerce.number().int().positive().optional(),
  }), req.body);
  const patientId = req.user.role === 'ADMIN' ? body.patientId : req.user.id;
  if (!patientId) throw new HttpError(400, 'Choose a patient for this booking.');
  const patient = (await query(`SELECT id, name, phone, is_active FROM users WHERE id=$1 AND role='PATIENT'`, [patientId])).rows[0];
  if (!patient || !patient.is_active) throw new HttpError(404, 'Patient not found.');

  let appt;
  try {
    appt = await tx(async (client) => {
      const { slot } = await assertBookable(client, body.doctorId, body.start);
      const { rows } = await client.query(
        `INSERT INTO appointments (doctor_id, patient_id, start_at, end_at, reason) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
        [body.doctorId, patientId, slot.start, slot.end, body.reason || null]);
      await scheduleReminders(client, rows[0], !!patient.phone);
      await audit(client, req.user.id, 'BOOK', 'appointment', rows[0].id);
      return rows[0];
    });
  } catch (e) { throw conflict(e); }

  const full = await loadAppt(appt.id);
  const when = fmtLocal(full.start_at);
  notifyUser(patientId, 'Appointment confirmed', `Your appointment with ${full.doctor_name} (${full.specialization}) is confirmed for ${when}. We’ll remind you 24 hours and 1 hour before.`).catch(() => {});
  const docUser = (await query('SELECT user_id FROM doctors WHERE id=$1', [full.doctor_id])).rows[0];
  if (docUser) notifyUser(docUser.user_id, 'New booking', `${full.patient_name} booked ${when}.`, { email: false }).catch(() => {});
  res.status(201).json({ appointment: full });
}));

// My appointments (patient: own, doctor: their schedule)
router.get('/me', h(async (req, res) => {
  const scope = req.query.scope || 'all';
  const params = [];
  let where = '';
  if (req.user.role === 'PATIENT') { params.push(req.user.id); where = `a.patient_id=$1`; }
  else if (req.user.role === 'DOCTOR') { params.push(req.user.doctor_id); where = `a.doctor_id=$1`; }
  else { where = 'TRUE'; }
  if (scope === 'upcoming') where += ` AND a.status='BOOKED' AND a.end_at >= now()`;
  if (scope === 'past') where += ` AND (a.end_at < now() OR a.status <> 'BOOKED')`;
  const order = scope === 'upcoming' ? 'ASC' : 'DESC';
  const { rows } = await query(`${APPT_SELECT} WHERE ${where} ORDER BY a.start_at ${order} LIMIT 200`, params);
  res.json({ appointments: rows });
}));

router.get('/:id', h(async (req, res) => {
  const appt = await loadAppt(req.params.id);
  if (!appt || !canAccess(req.user, appt)) throw new HttpError(404, 'Appointment not found.');
  res.json({ appointment: appt });
}));

router.patch('/:id/cancel', h(async (req, res) => {
  const appt = await loadAppt(req.params.id);
  if (!appt || !canAccess(req.user, appt)) throw new HttpError(404, 'Appointment not found.');
  if (appt.status !== 'BOOKED') throw new HttpError(400, 'Only booked appointments can be cancelled.');
  if (req.user.role === 'PATIENT') {
    const hoursLeft = (new Date(appt.start_at) - Date.now()) / 36e5;
    if (hoursLeft < CANCEL_WINDOW_HOURS) throw new HttpError(400, `Appointments can be cancelled up to ${CANCEL_WINDOW_HOURS} hours before. Please call the clinic.`);
  }
  await tx(async (client) => {
    await client.query(`UPDATE appointments SET status='CANCELLED', cancelled_by=$2, updated_at=now() WHERE id=$1`, [appt.id, req.user.id]);
    await cancelReminders(client, appt.id);
    await audit(client, req.user.id, 'CANCEL', 'appointment', appt.id);
  });
  const when = fmtLocal(appt.start_at);
  notifyUser(appt.patient_id, 'Appointment cancelled', `Your appointment with ${appt.doctor_name} on ${when} has been cancelled.`).catch(() => {});
  res.json({ appointment: await loadAppt(appt.id) });
}));

router.patch('/:id/reschedule', requireRole('PATIENT', 'ADMIN'), h(async (req, res) => {
  const body = parse(z.object({ start: z.string().datetime({ offset: true }) }), req.body);
  const appt = await loadAppt(req.params.id);
  if (!appt || !canAccess(req.user, appt)) throw new HttpError(404, 'Appointment not found.');
  if (appt.status !== 'BOOKED') throw new HttpError(400, 'Only booked appointments can be rescheduled.');
  try {
    await tx(async (client) => {
      const { slot } = await assertBookable(client, appt.doctor_id, body.start, appt.id);
      await client.query(`UPDATE appointments SET start_at=$2, end_at=$3, updated_at=now() WHERE id=$1`, [appt.id, slot.start, slot.end]);
      await client.query(`DELETE FROM reminders WHERE appointment_id=$1 AND status='PENDING'`, [appt.id]);
      await scheduleReminders(client, { id: appt.id, start_at: slot.start }, !!appt.patient_phone);
      await audit(client, req.user.id, 'RESCHEDULE', 'appointment', appt.id);
    });
  } catch (e) { throw conflict(e); }
  const updated = await loadAppt(appt.id);
  notifyUser(appt.patient_id, 'Appointment rescheduled', `Your appointment with ${appt.doctor_name} is now on ${fmtLocal(updated.start_at)}.`).catch(() => {});
  res.json({ appointment: updated });
}));

// Doctor/admin: mark completed or no-show, add notes
router.patch('/:id/status', requireRole('DOCTOR', 'ADMIN'), h(async (req, res) => {
  const body = parse(z.object({ status: z.enum(['COMPLETED', 'NO_SHOW', 'BOOKED']), notes: z.string().max(2000).optional() }), req.body);
  const appt = await loadAppt(req.params.id);
  if (!appt || !canAccess(req.user, appt)) throw new HttpError(404, 'Appointment not found.');
  if (appt.status === 'CANCELLED') throw new HttpError(400, 'This appointment was cancelled.');
  if (body.status !== 'BOOKED' && new Date(appt.start_at) > new Date()) throw new HttpError(400, 'You can only close an appointment after it has started.');
  await query(`UPDATE appointments SET status=$2, notes=COALESCE($3, notes), updated_at=now() WHERE id=$1`, [appt.id, body.status, body.notes ?? null]);
  if (body.status !== 'BOOKED') await query(`UPDATE reminders SET status='CANCELLED' WHERE appointment_id=$1 AND status='PENDING'`, [appt.id]);
  await audit({ query }, req.user.id, `STATUS_${body.status}`, 'appointment', appt.id);
  res.json({ appointment: await loadAppt(appt.id) });
}));

module.exports = router;
module.exports.APPT_SELECT = APPT_SELECT;
