const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const { query } = require('../db');
const { sign, authenticate, HttpError } = require('../auth');
const { h, parse } = require('../util');
const { notifyUser } = require('../notify');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, role: u.role, doctorId: u.doctor_id || null });

router.post('/register', h(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2, 'Please enter your full name').max(80),
    email: z.string().trim().toLowerCase().email('Please enter a valid email'),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Please enter a valid phone number').optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters').max(100),
  }), req.body);
  const exists = await query('SELECT 1 FROM users WHERE email=$1', [body.email]);
  if (exists.rowCount) throw new HttpError(409, 'An account with this email already exists. Try signing in.');
  const hash = await bcrypt.hash(body.password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, phone, password_hash, role) VALUES ($1,$2,$3,$4,'PATIENT') RETURNING *`,
    [body.name, body.email, body.phone || null, hash]);
  notifyUser(rows[0].id, 'Welcome to MediSlot', `Hi ${body.name.split(' ')[0]}, your account is ready. Book a specialist any time — we’ll remind you before every visit.`).catch(() => {});
  res.status(201).json({ token: sign(rows[0]), user: publicUser(rows[0]) });
}));

router.post('/login', h(async (req, res) => {
  const body = parse(z.object({ email: z.string().trim().toLowerCase().email('Please enter a valid email'), password: z.string().min(1, 'Please enter your password') }), req.body);
  const { rows } = await query(
    'SELECT u.*, d.id AS doctor_id FROM users u LEFT JOIN doctors d ON d.user_id=u.id WHERE u.email=$1', [body.email]);
  const u = rows[0];
  // Same message for unknown email and wrong password — don't reveal which accounts exist.
  if (!u || !(await bcrypt.compare(body.password, u.password_hash))) throw new HttpError(401, 'Incorrect email or password.');
  if (!u.is_active) throw new HttpError(403, 'This account has been disabled. Please contact the clinic.');
  res.json({ token: sign(u), user: publicUser(u) });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.patch('/me', authenticate, h(async (req, res) => {
  const body = parse(z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'Please enter a valid phone number').optional().or(z.literal('')),
  }), req.body);
  const { rows } = await query(
    `UPDATE users SET name=COALESCE($2,name), phone=CASE WHEN $3::text IS NULL THEN phone WHEN $3='' THEN NULL ELSE $3 END WHERE id=$1 RETURNING *`,
    [req.user.id, body.name ?? null, body.phone ?? null]);
  res.json({ user: publicUser({ ...rows[0], doctor_id: req.user.doctor_id }) });
}));

module.exports = router;
