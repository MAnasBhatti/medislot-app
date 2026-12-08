/**
 * Schedule management. Mounted twice:
 *   /api/doctor/...                 → the signed-in doctor manages their own schedule
 *   /api/admin/doctors/:doctorId/... → an admin manages any doctor's schedule
 */
const express = require('express');
const { z } = require('zod');
const { DateTime } = require('luxon');
const { query, tx } = require('../db');
const { HttpError } = require('../auth');
const { h, parse, audit } = require('../util');
const { CLINIC_TZ } = require('../time');
const { APPT_SELECT } = require('./appointments');

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM (24h)');

module.exports = function scheduleRouter(resolveDoctorId) {
  const router = express.Router({ mergeParams: true });
  const did = (req) => {
    const id = resolveDoctorId(req);
    if (!id) throw new HttpError(404, 'Doctor profile not found.');
    return Number(id);
  };

  router.get('/availability', h(async (req, res) => {
    const { rows } = await query('SELECT id, day_of_week, to_char(start_time, \'HH24:MI\') AS start_time, to_char(end_time, \'HH24:MI\') AS end_time FROM availability WHERE doctor_id=$1 ORDER BY day_of_week, start_time', [did(req)]);
    const doc = await query('SELECT slot_minutes FROM doctors WHERE id=$1', [did(req)]);
    res.json({ availability: rows, slotMinutes: doc.rows[0]?.slot_minutes });
  }));

  // Replace the whole weekly schedule atomically. Existing bookings are kept.
  router.put('/availability', h(async (req, res) => {
    const body = parse(z.object({
      slotMinutes: z.coerce.number().int().min(10).max(120).optional(),
      blocks: z.array(z.object({ day_of_week: z.coerce.number().int().min(0).max(6), start_time: time, end_time: time }))
        .max(50),
    }), req.body);
    for (const b of body.blocks) if (b.end_time <= b.start_time) throw new HttpError(400, 'Each block must end after it starts.');
    // reject overlapping blocks on the same day
    for (let d = 0; d < 7; d++) {
      const day = body.blocks.filter((b) => b.day_of_week === d).sort((a, b) => a.start_time.localeCompare(b.start_time));
      for (let i = 1; i < day.length; i++) if (day[i].start_time < day[i - 1].end_time) throw new HttpError(400, 'Working hours on the same day overlap.');
    }
    const id = did(req);
    await tx(async (c) => {
      await c.query('DELETE FROM availability WHERE doctor_id=$1', [id]);
      for (const b of body.blocks) await c.query('INSERT INTO availability (doctor_id, day_of_week, start_time, end_time) VALUES ($1,$2,$3,$4)', [id, b.day_of_week, b.start_time, b.end_time]);
      if (body.slotMinutes) await c.query('UPDATE doctors SET slot_minutes=$2 WHERE id=$1', [id, body.slotMinutes]);
      await audit(c, req.user.id, 'UPDATE_AVAILABILITY', 'doctor', id);
    });
    res.json({ ok: true });
  }));

  router.get('/time-off', h(async (req, res) => {
    const { rows } = await query('SELECT * FROM time_off WHERE doctor_id=$1 AND end_at > now() - interval \'1 day\' ORDER BY start_at', [did(req)]);
    res.json({ timeOff: rows });
  }));

  // Body: { from: 'YYYY-MM-DD', to: 'YYYY-MM-DD', reason } — whole local days
  router.post('/time-off', h(async (req, res) => {
    const body = parse(z.object({ from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), reason: z.string().max(200).optional() }), req.body);
    const start = DateTime.fromISO(body.from, { zone: CLINIC_TZ }).startOf('day');
    const end = DateTime.fromISO(body.to, { zone: CLINIC_TZ }).endOf('day');
    if (!start.isValid || !end.isValid || end < start) throw new HttpError(400, 'Choose a valid date range.');
    const id = did(req);
    const { rows } = await query('INSERT INTO time_off (doctor_id, start_at, end_at, reason) VALUES ($1,$2,$3,$4) RETURNING *', [id, start.toUTC().toISO(), end.toUTC().toISO(), body.reason || null]);
    const clash = await query(`SELECT COUNT(*)::int AS n FROM appointments WHERE doctor_id=$1 AND status='BOOKED' AND start_at < $3 AND end_at > $2`, [id, rows[0].start_at, rows[0].end_at]);
    res.status(201).json({ timeOff: rows[0], affectedBookings: clash.rows[0].n });
  }));

  router.delete('/time-off/:timeOffId', h(async (req, res) => {
    const r = await query('DELETE FROM time_off WHERE id=$1 AND doctor_id=$2', [req.params.timeOffId, did(req)]);
    if (!r.rowCount) throw new HttpError(404, 'Leave entry not found.');
    res.json({ ok: true });
  }));

  // Day view: ?date=YYYY-MM-DD (defaults to today)
  router.get('/appointments', h(async (req, res) => {
    const date = req.query.date || DateTime.now().setZone(CLINIC_TZ).toISODate();
    const day = DateTime.fromISO(String(date), { zone: CLINIC_TZ });
    if (!day.isValid) throw new HttpError(400, 'Invalid date.');
    const { rows } = await query(`${APPT_SELECT} WHERE a.doctor_id=$1 AND a.start_at >= $2 AND a.start_at <= $3 ORDER BY a.start_at`,
      [did(req), day.startOf('day').toUTC().toISO(), day.endOf('day').toUTC().toISO()]);
    res.json({ date: day.toISODate(), appointments: rows });
  }));

  router.patch('/profile', h(async (req, res) => {
    const body = parse(z.object({ bio: z.string().max(1000).optional(), fee: z.coerce.number().int().min(0).max(100000).optional(), specialization: z.string().min(2).max(60).optional() }), req.body);
    const { rows } = await query(`UPDATE doctors SET bio=COALESCE($2,bio), fee=COALESCE($3,fee), specialization=COALESCE($4,specialization) WHERE id=$1 RETURNING *`,
      [did(req), body.bio ?? null, body.fee ?? null, body.specialization ?? null]);
    res.json({ doctor: rows[0] });
  }));

  return router;
};
