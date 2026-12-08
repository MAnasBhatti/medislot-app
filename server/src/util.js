const { HttpError } = require('./auth');

/** Wrap async route handlers so errors reach the error middleware. */
const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** Validate with a zod schema; throws 400 with field messages. */
function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    const fields = {};
    for (const i of r.error.issues) fields[i.path.join('.') || '_'] = i.message;
    throw new HttpError(400, Object.values(fields)[0] || 'Invalid input', fields);
  }
  return r.data;
}

const audit = (db, userId, action, entity, entityId) =>
  db.query('INSERT INTO audit_log (user_id, action, entity, entity_id) VALUES ($1,$2,$3,$4)', [userId, action, entity, entityId]).catch(() => {});

module.exports = { h, parse, audit };
