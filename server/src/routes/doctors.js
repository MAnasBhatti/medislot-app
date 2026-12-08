const router = require('express').Router();
const { query } = require('../db');
const { HttpError } = require('../auth');
const { h } = require('../util');
const { slotsFor, nextAvailable } = require('../slots');

const DOCTOR_SELECT = `
  SELECT d.id, u.name, u.email, d.specialization, d.bio, d.fee, d.experience_years, d.rating, d.photo, d.slot_minutes
    FROM doctors d JOIN users u ON u.id = d.user_id
   WHERE u.is_active = TRUE`;

router.get('/specializations', h(async (_req, res) => {
  const { rows } = await query(`SELECT d.specialization AS name, COUNT(*)::int AS count FROM doctors d JOIN users u ON u.id=d.user_id
    WHERE u.is_active GROUP BY d.specialization ORDER BY d.specialization`);
  res.json({ specializations: rows });
}));

router.get('/', h(async (req, res) => {
  const params = [];
  let sql = DOCTOR_SELECT;
  if (req.query.specialization) { params.push(req.query.specialization); sql += ` AND d.specialization = $${params.length}`; }
  if (req.query.search) { params.push(`%${String(req.query.search).trim()}%`); sql += ` AND (u.name ILIKE $${params.length} OR d.specialization ILIKE $${params.length})`; }
  sql += ' ORDER BY d.rating DESC, u.name';
  const { rows } = await query(sql, params);
  const withNext = await Promise.all(rows.map(async (d) => ({ ...d, rating: Number(d.rating), nextAvailable: await nextAvailable(d.id, 10) })));
  res.json({ doctors: withNext });
}));

router.get('/:id', h(async (req, res) => {
  const { rows } = await query(`${DOCTOR_SELECT} AND d.id = $1`, [req.params.id]);
  if (!rows[0]) throw new HttpError(404, 'Doctor not found.');
  const avail = await query('SELECT day_of_week, start_time, end_time FROM availability WHERE doctor_id=$1 ORDER BY day_of_week, start_time', [req.params.id]);
  res.json({ doctor: { ...rows[0], rating: Number(rows[0].rating), availability: avail.rows } });
}));

router.get('/:id/slots', h(async (req, res) => {
  const date = String(req.query.date || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new HttpError(400, 'Query param "date" must be YYYY-MM-DD.');
  const { doctor, slots } = await slotsFor(Number(req.params.id), date);
  if (!doctor) throw new HttpError(404, 'Doctor not found.');
  res.json({ date, slots });
}));

module.exports = router;
