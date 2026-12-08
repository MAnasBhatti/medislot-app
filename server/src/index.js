const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { query } = require('./db');
const { authenticate, requireRole, HttpError } = require('./auth');
const { h } = require('./util');
const { startReminderWorker, smtpReady, smsReady } = require('./notify');
const scheduleRouter = require('./routes/schedule');

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS: comma-separated list in CORS_ORIGIN, e.g. "https://medislot.vercel.app,http://localhost:5173"
const allowed = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => {
    if (!origin || allowed.includes('*') || allowed.includes(origin) || /\.vercel\.app$/.test(new URL(origin).hostname)) return cb(null, true);
    cb(null, false);
  },
}));

// Image upload accepts raw bytes; register before the JSON parser
app.post('/api/media/:name', express.raw({ type: () => true, limit: '12mb' }), h(async (req, res) => {
  if (!process.env.UPLOAD_KEY || req.query.key !== process.env.UPLOAD_KEY) throw new HttpError(403, 'Invalid upload key.');
  const name = String(req.params.name).replace(/[^a-z0-9._-]/gi, '');
  const mime = String(req.query.type || 'image/webp');
  if (!/^image\//.test(mime) || !req.body?.length) throw new HttpError(400, 'Expected image bytes.');
  await query(`INSERT INTO media (name, mime, data) VALUES ($1,$2,$3) ON CONFLICT (name) DO UPDATE SET mime=$2, data=$3, updated_at=now()`, [name, mime, req.body]);
  res.json({ ok: true, name, bytes: req.body.length });
}));

app.use(express.json({ limit: '100kb' }));

app.get('/', (_req, res) => res.json({ name: 'MediSlot API', status: 'ok', docs: '/api/health' }));
app.get('/api/health', h(async (_req, res) => {
  await query('SELECT 1');
  res.json({ status: 'ok', db: 'up', email: smtpReady ? 'smtp' : 'simulated', sms: smsReady ? 'twilio' : 'simulated', time: new Date().toISOString() });
}));

app.get('/api/media/:name', h(async (req, res) => {
  const { rows } = await query('SELECT mime, data, updated_at FROM media WHERE name=$1', [req.params.name]);
  if (!rows[0]) throw new HttpError(404, 'Image not found.');
  res.set('Content-Type', rows[0].mime);
  res.set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400');
  res.set('ETag', `"${rows[0].updated_at.getTime()}"`);
  res.send(rows[0].data);
}));

const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 50, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Please wait a few minutes.' } });
const bookLimiter = rateLimit({ windowMs: 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many requests. Slow down a little.' } });

app.use('/api/auth', authLimiter, require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', bookLimiter, require('./routes/appointments'));
app.use('/api/doctor', authenticate, requireRole('DOCTOR'), scheduleRouter((req) => req.user.doctor_id));
app.use('/api/admin', authenticate, requireRole('ADMIN'), require('./routes/admin'));

app.get('/api/me/notifications', authenticate, h(async (req, res) => {
  const { rows } = await query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 50', [req.user.id]);
  res.json({ notifications: rows, unread: rows.filter((n) => !n.read_at).length });
}));
app.post('/api/me/notifications/read', authenticate, h(async (req, res) => {
  await query('UPDATE notifications SET read_at=now() WHERE user_id=$1 AND read_at IS NULL', [req.user.id]);
  res.json({ ok: true });
}));

app.use((_req, _res, next) => next(new HttpError(404, 'Route not found.')));
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  const status = err.status || (err.type === 'entity.parse.failed' ? 400 : 500);
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on our side. Please try again.' : err.message, details: err.details });
});

const PORT = process.env.PORT || 4000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`MediSlot API listening on :${PORT}`));
  if (process.env.DISABLE_WORKER !== 'true') startReminderWorker();
}
module.exports = app;
