const { DateTime } = require('luxon');
const { query } = require('./db');
const { generateSlots, CLINIC_TZ } = require('./time');

/** Load everything the slot engine needs for one doctor on one local date. */
async function slotsFor(doctorId, date, db = { query }) {
  const day = DateTime.fromISO(date, { zone: CLINIC_TZ });
  if (!day.isValid) return { doctor: null, slots: [] };
  const from = day.startOf('day').toUTC().toISO();
  const to = day.endOf('day').toUTC().toISO();
  // A transaction client can only run one query at a time, so these run sequentially.
  const doc = await db.query(`SELECT d.*, u.is_active FROM doctors d JOIN users u ON u.id=d.user_id WHERE d.id=$1`, [doctorId]);
  const avail = await db.query('SELECT day_of_week, start_time, end_time FROM availability WHERE doctor_id=$1', [doctorId]);
  const off = await db.query('SELECT start_at, end_at FROM time_off WHERE doctor_id=$1 AND start_at < $3 AND end_at > $2', [doctorId, from, to]);
  const booked = await db.query(`SELECT start_at, end_at FROM appointments WHERE doctor_id=$1 AND status='BOOKED' AND start_at < $3 AND end_at > $2`, [doctorId, from, to]);
  const doctor = doc.rows[0];
  if (!doctor || !doctor.is_active) return { doctor: null, slots: [] };
  const slots = generateSlots({
    date, slotMinutes: doctor.slot_minutes, availability: avail.rows, timeOff: off.rows, booked: booked.rows,
  });
  return { doctor, slots };
}

/** First free slot in the next `days` days (used for "Next available" on cards). */
async function nextAvailable(doctorId, days = 14) {
  const today = DateTime.now().setZone(CLINIC_TZ);
  for (let i = 0; i < days; i++) {
    const date = today.plus({ days: i }).toISODate();
    const { slots } = await slotsFor(doctorId, date);
    const free = slots.find((s) => s.available);
    if (free) return free.start;
  }
  return null;
}

module.exports = { slotsFor, nextAvailable };
