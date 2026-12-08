const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query, tx } = require('../db');
const { HttpError } = require('../auth');
const { h, parse, audit } = require('../util');
const { APPT_SELECT } = require('./appointments');
const scheduleRouter = require('./schedule');

// Stats for the overview dashboard
router.get('/stats', h(async (_req, res) => {
  const [today, upcoming, cancel, reminders, perDay, topDoctors, counts] = await Promise.all([
    query(`SELECT COUNT(*)::int AS n FROM appointments WHERE (start_at AT TIME ZONE 'Asia/Karachi')::date = (now() AT TIME ZONE 'Asia/Karachi')::date AND status <> 'CANCELLED'`),
    query(`SELECT COUNT(*)::int AS n FROM appointments WHERE status='BOOKED' AND start_at BETWEEN now() AND now() + interval '7 days'`),
    query(`SELECT COUNT(*) FILTER (WHERE status='CANCELLED')::float / GREATEST(COUNT(*),1) AS rate FROM appointments WHERE created_at > now() - interval '30 days'`),
    query(`SELECT COUNT(*)::int AS n FROM reminders WHERE status IN ('SENT','SIMULATED')`),
    query(`SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(c.n,0)::int AS count
             FROM generate_series((now() AT TIME ZONE 'Asia/Karachi')::date - 13, (now() AT TIME ZONE 'Asia/Karachi')::date, interval '1 day') d
             LEFT JOIN (SELECT (created_at AT TIME ZONE 'Asia/Karachi')::date AS day, COUNT(*) AS n FROM appointments GROUP BY 1) c ON c.day = d::date
            ORDER BY d`),
    query(`SELECT du.name, d.specialization, COUNT(a.id)::int AS bookings FROM doctors d JOIN users du ON du.id=d.user_id
             LEFT JOIN appointments a ON a.doctor_id=d.id AND a.status <> 'CANCELLED' GROUP BY du.name, d.specialization ORDER BY bookings DESC LIMIT 5`),
    query(`SELECT role, COUNT(*)::int AS n FROM users GROUP BY role`),
  ]);
  res.json({
    todayBookings: today.rows[0].n,
    upcoming7d: upcoming.rows[0].n,
    cancellationRate: Number(cancel.rows[0].rate || 0),
    remindersSent: reminders.rows[0].n,
    bookingsPerDay: perDay.rows,
    topDoctors: topDoctors.rows,
    users: Object.fromEntries(counts.rows.map((r) => [r.role, r.n])),
  });
}));

// All bookings, filterable + paginated
router.get('/appointments', h(async (req, res) => {
  const where = []; const p = [];
  if (req.query.status) { p.push(req.query.status); where.push(`a.status=$${p.length}`); }
  if (req.query.doctorId) { p.push(req.query.doctorId); where.push(`a.doctor_id=$${p.length}`); }
  if (req.query.from) { p.push(req.query.from); where.push(`a.start_at >= $${p.length}`); }
  if (req.query.to) { p.push(req.query.to); where.push(`a.start_at <= $${p.length}`); }
  if (req.query.search) { p.push(`%${req.query.search}%`); where.push(`(pu.name ILIKE $${p.length} OR du.name ILIKE $${p.length})`); }
  const page = Math.max(1, Number(req.query.page || 1)); const size = Math.min(100, Number(req.query.pageSize || 20));
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = await query(`SELECT COUNT(*)::int AS n FROM appointments a JOIN doctors d ON d.id=a.doctor_id JOIN users du ON du.id=d.user_id JOIN users pu ON pu.id=a.patient_id ${w}`, p);
  const { rows } = await query(`${APPT_SELECT} ${w} ORDER BY a.start_at DESC LIMIT ${size} OFFSET ${(page - 1) * size}`, p);
  res.json({ appointments: rows, total: total.rows[0].n, page, pageSize: size });
}));

router.get('/users', h(async (req, res) => {
  const p = []; let w = '';
  if (req.query.role) { p.push(req.query.role); w = `WHERE u.role=$1`; }
  const { rows } = await query(`SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, u.created_at, d.id AS doctor_id, d.specialization,
      (SELECT COUNT(*)::int FROM appointments a WHERE a.patient_id=u.id) AS bookings
      FROM users u LEFT JOIN doctors d ON d.user_id=u.id ${w} ORDER BY u.created_at DESC LIMIT 500`, p);
  res.json({ users: rows });
}));

router.patch('/users/:id', h(async (req, res) => {
  const body = parse(z.object({ is_active: z.boolean() }), req.body);
  if (Number(req.params.id) === req.user.id) throw new HttpError(400, 'You cannot disable your own account.');
  const { rows } = await query('UPDATE users SET is_active=$2 WHERE id=$1 RETURNING id, name, is_active', [req.params.id, body.is_active]);
  if (!rows[0]) throw new HttpError(404, 'User not found.');
  await audit({ query }, req.user.id, body.is_active ? 'ACTIVATE' : 'DEACTIVATE', 'user', rows[0].id);
  res.json({ user: rows[0] });
}));

// Onboard a doctor: creates the login + profile + default Mon–Sat hours
router.post('/doctors', h(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2), email: z.string().trim().toLowerCase().email(), phone: z.string().optional(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    specialization: z.string().trim().min(2), bio: z.string().max(1000).optional(),
    fee: z.coerce.number().int().min(0).default(2500), experience_years: z.coerce.number().int().min(0).max(60).default(1),
    slot_minutes: z.coerce.number().int().min(10).max(120).default(30), photo: z.string().max(500).optional(),
  }), req.body);
  const exists = await query('SELECT 1 FROM users WHERE email=$1', [body.email]);
  if (exists.rowCount) throw new HttpError(409, 'A user with this email already exists.');
  const doctor = await tx(async (c) => {
    const hash = await bcrypt.hash(body.password, 10);
    const u = await c.query(`INSERT INTO users (name,email,phone,password_hash,role) VALUES ($1,$2,$3,$4,'DOCTOR') RETURNING id`, [body.name, body.email, body.phone || null, hash]);
    const d = await c.query(`INSERT INTO doctors (user_id, specialization, bio, fee, experience_years, slot_minutes, photo) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [u.rows[0].id, body.specialization, body.bio || '', body.fee, body.experience_years, body.slot_minutes, body.photo || null]);
    for (let day = 1; day <= 6; day++) {
      await c.query(`INSERT INTO availability (doctor_id, day_of_week, start_time, end_time) VALUES ($1,$2,'09:00','13:00'),($1,$2,'15:00','18:00')`, [d.rows[0].id, day]);
    }
    await audit(c, req.user.id, 'CREATE_DOCTOR', 'doctor', d.rows[0].id);
    return d.rows[0];
  });
  res.status(201).json({ doctor });
}));

router.patch('/doctors/:doctorId', h(async (req, res) => {
  const body = parse(z.object({
    specialization: z.string().min(2).optional(), bio: z.string().max(1000).optional(), fee: z.coerce.number().int().min(0).optional(),
    experience_years: z.coerce.number().int().min(0).optional(), photo: z.string().max(500).optional(),
  }), req.body);
  const { rows } = await query(`UPDATE doctors SET specialization=COALESCE($2,specialization), bio=COALESCE($3,bio), fee=COALESCE($4,fee),
      experience_years=COALESCE($5,experience_years), photo=COALESCE($6,photo) WHERE id=$1 RETURNING *`,
    [req.params.doctorId, body.specialization ?? null, body.bio ?? null, body.fee ?? null, body.experience_years ?? null, body.photo ?? null]);
  if (!rows[0]) throw new HttpError(404, 'Doctor not found.');
  res.json({ doctor: rows[0] });
}));

// Admin can manage any doctor's schedule
router.use('/doctors/:doctorId', scheduleRouter((req) => req.params.doctorId));

module.exports = router;
