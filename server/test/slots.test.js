const test = require('node:test');
const assert = require('node:assert');
const { generateSlots, overlaps } = require('../src/time');

// Fixed "now": Tue 8 Dec 2026, 08:00 Karachi (03:00 UTC)
const now = new Date('2026-12-08T03:00:00Z');
const availability = [{ day_of_week: 3, start_time: '09:00', end_time: '11:00' }]; // Wednesday

test('overlap formula', () => {
  assert.equal(overlaps(1, 3, 2, 4), true);
  assert.equal(overlaps(1, 2, 2, 3), false); // touching edges do not overlap
});

test('splits availability into fixed slots in clinic time', () => {
  const s = generateSlots({ date: '2026-12-09', slotMinutes: 30, availability, now });
  assert.deepEqual(s.map((x) => x.label), ['09:00', '09:30', '10:00', '10:30']);
  assert.equal(s[0].start, '2026-12-09T04:00:00.000Z'); // 09:00 PKT = 04:00 UTC
});

test('booked slots are marked unavailable, time off removes slots', () => {
  const s = generateSlots({
    date: '2026-12-09', slotMinutes: 30, availability, now,
    booked: [{ start_at: '2026-12-09T04:30:00Z', end_at: '2026-12-09T05:00:00Z' }],
    timeOff: [{ start_at: '2026-12-09T05:30:00Z', end_at: '2026-12-09T06:00:00Z' }],
  });
  assert.deepEqual(s.map((x) => [x.label, x.available]), [['09:00', true], ['09:30', false], ['10:00', true]]);
});

test('no slots on days without hours, in the past, or too far ahead', () => {
  assert.equal(generateSlots({ date: '2026-12-10', slotMinutes: 30, availability, now }).length, 0);
  assert.equal(generateSlots({ date: '2026-12-02', slotMinutes: 30, availability, now }).length, 0);
  assert.equal(generateSlots({ date: '2027-03-03', slotMinutes: 30, availability, now }).length, 0);
});

test('minimum notice hides slots starting within the next hour', () => {
  const lateNow = new Date('2026-12-09T03:45:00Z'); // 08:45 PKT
  const s = generateSlots({ date: '2026-12-09', slotMinutes: 30, availability, now: lateNow });
  assert.equal(s[0].label, '10:00');
});
