/**
 * Slot engine. Slots are never stored — they are generated on request from:
 *   weekly availability  −  time off  −  BOOKED appointments  −  past / too-soon times
 * All instants are handled in UTC; the clinic's local zone is only used to interpret
 * weekly hours ("Mon 09:00–13:00") and for display.
 */
const { DateTime } = require('luxon');

const CLINIC_TZ = process.env.CLINIC_TZ || 'Asia/Karachi';
const MIN_NOTICE_MIN = Number(process.env.MIN_NOTICE_MIN || 60); // can't book within the next hour
const MAX_DAYS_AHEAD = Number(process.env.MAX_DAYS_AHEAD || 30);

/** Two ranges overlap when startA < endB AND startB < endA. */
const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

const toMs = (v) => (v instanceof Date ? v.getTime() : new Date(v).getTime());

function parseTime(t) {
  const [h, m] = String(t).split(':').map(Number);
  return { hour: h, minute: m };
}

function periodOf(hour) {
  if (hour < 12) return 'Morning';
  if (hour < 17) return 'Afternoon';
  return 'Evening';
}

/**
 * @param {object} p
 * @param {string} p.date            'YYYY-MM-DD' in clinic time
 * @param {number} p.slotMinutes
 * @param {Array}  p.availability    [{day_of_week, start_time, end_time}]
 * @param {Array}  p.timeOff         [{start_at, end_at}]
 * @param {Array}  p.booked          [{start_at, end_at}]
 * @param {Date}   [p.now]
 * @returns {Array<{start:string,end:string,label:string,period:string,available:boolean}>}
 */
function generateSlots({ date, slotMinutes, availability, timeOff = [], booked = [], now = new Date() }) {
  const day = DateTime.fromISO(date, { zone: CLINIC_TZ });
  if (!day.isValid) return [];
  const nowDt = DateTime.fromJSDate(now).setZone(CLINIC_TZ);
  const lastDay = nowDt.startOf('day').plus({ days: MAX_DAYS_AHEAD });
  if (day.startOf('day') < nowDt.startOf('day') || day.startOf('day') > lastDay) return [];

  const dow = day.weekday % 7; // luxon: Mon=1..Sun=7  →  Sun=0
  const earliest = nowDt.plus({ minutes: MIN_NOTICE_MIN }).toMillis();
  const slots = [];

  for (const a of availability.filter((x) => Number(x.day_of_week) === dow)) {
    const s = parseTime(a.start_time);
    const e = parseTime(a.end_time);
    let cursor = day.set({ hour: s.hour, minute: s.minute, second: 0, millisecond: 0 });
    const blockEnd = day.set({ hour: e.hour, minute: e.minute, second: 0, millisecond: 0 });

    while (cursor.plus({ minutes: slotMinutes }) <= blockEnd) {
      const st = cursor.toMillis();
      const en = cursor.plus({ minutes: slotMinutes }).toMillis();
      const blocked = timeOff.some((t) => overlaps(st, en, toMs(t.start_at), toMs(t.end_at)));
      if (!blocked && st >= earliest) {
        const taken = booked.some((b) => overlaps(st, en, toMs(b.start_at), toMs(b.end_at)));
        slots.push({
          start: new Date(st).toISOString(),
          end: new Date(en).toISOString(),
          label: cursor.toFormat('HH:mm'),
          period: periodOf(cursor.hour),
          available: !taken,
        });
      }
      cursor = cursor.plus({ minutes: slotMinutes });
    }
  }
  return slots.sort((x, y) => x.start.localeCompare(y.start));
}

const fmtLocal = (iso, fmt = "ccc, d LLL · h:mm a") =>
  DateTime.fromJSDate(new Date(iso)).setZone(CLINIC_TZ).toFormat(fmt);

const localDate = (iso) => DateTime.fromJSDate(new Date(iso)).setZone(CLINIC_TZ).toISODate();

module.exports = { generateSlots, overlaps, fmtLocal, localDate, CLINIC_TZ, MIN_NOTICE_MIN, MAX_DAYS_AHEAD };
