const jwt = require('jsonwebtoken');
const { query } = require('./db');

const SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const TTL = process.env.JWT_TTL || '7d';

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const sign = (user) => jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: TTL });

/** Verifies the bearer token and loads the current (active) user. */
async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) throw new HttpError(401, 'Please sign in to continue.');
    let payload;
    try { payload = jwt.verify(token, SECRET); } catch { throw new HttpError(401, 'Your session has expired. Please sign in again.'); }
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.is_active, d.id AS doctor_id
         FROM users u LEFT JOIN doctors d ON d.user_id = u.id WHERE u.id = $1`, [payload.sub]);
    const user = rows[0];
    if (!user || !user.is_active) throw new HttpError(401, 'Account not found or disabled.');
    req.user = user;
    next();
  } catch (e) { next(e); }
}

/** Role guard — always enforced on the server, never only in the UI. */
const requireRole = (...roles) => (req, _res, next) =>
  roles.includes(req.user?.role) ? next() : next(new HttpError(403, 'You do not have access to this action.'));

module.exports = { sign, authenticate, requireRole, HttpError };
