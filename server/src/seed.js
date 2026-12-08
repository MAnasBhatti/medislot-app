/**
 * Seeds demo data once (skips if an admin already exists).
 * Demo logins:
 *   admin@medislot.pk   / Admin@123
 *   imran@medislot.pk   / Doctor@123   (any seeded doctor uses Doctor@123)
 *   patient@medislot.pk / Patient@123
 */
const bcrypt = require('bcryptjs');
const { DateTime } = require('luxon');
const { pool, tx } = require('./db');
const { CLINIC_TZ, generateSlots } = require('./time');

const DOCTORS = [
  { name: 'Dr. Imran Qureshi', email: 'imran@medislot.pk', spec: 'Cardiology', fee: 3500, exp: 18, rating: 4.9, photo: 'dr-cardio.webp',
    bio: 'Consultant cardiologist focused on preventive cardiology, hypertension and heart-failure care. Trained at Aga Khan University Hospital.' },
  { name: 'Dr. Ayesha Malik', email: 'ayesha@medislot.pk', spec: 'Dermatology', fee: 2800, exp: 9, rating: 4.8, photo: 'dr-derma.webp',
    bio: 'Medical and cosmetic dermatologist treating acne, eczema, pigmentation and hair loss with evidence-based care.' },
  { name: 'Dr. Hamza Siddiqui', email: 'hamza@medislot.pk', spec: 'Pediatrics', fee: 2500, exp: 7, rating: 4.9, photo: 'dr-pedia.webp',
    bio: 'Gentle, family-centred pediatric care from newborn checks to adolescent health, vaccinations and growth monitoring.' },
  { name: 'Dr. Sara Rehman', email: 'sara@medislot.pk', spec: 'Neurology', fee: 4500, exp: 22, rating: 5.0, photo: 'dr-neuro.webp',
    bio: 'Senior neurologist specialising in migraine, epilepsy and movement disorders, with two decades of clinical experience.' },
  { name: 'Dr. Bilal Ahmed', email: 'bilal@medislot.pk', spec: 'Orthopedics', fee: 3000, exp: 12, rating: 4.7, photo: null,
    bio: 'Orthopedic surgeon for sports injuries, joint pain and back problems — conservative treatment first.' },
  { name: 'Dr. Nida Farooq', email: 'nida@medislot.pk', spec: 'Gynecology', fee: 3200, exp: 14, rating: 4.9, photo: null,
    bio: 'Obstetrician & gynecologist providing antenatal care, PCOS management and women’s wellness consultations.' },
];

async function seed() {
  const { rows } = await pool.query(`SELECT 1 FROM users WHERE role='ADMIN' LIMIT 1`);
  if (rows.length) { console.log('[seed] data already present — skipping'); return; }

  await tx(async (c) => {
    const pw = async (p) => bcrypt.hash(p, 10);
    await c.query(`INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Clinic Admin','admin@medislot.pk','+92 300 0000000',$1,'ADMIN')`, [await pw('Admin@123')]);
    const doctorPw = await pw('Doctor@123');
    const doctorIds = [];
    for (const d of DOCTORS) {
      const u = await c.query(`INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'DOCTOR') RETURNING id`, [d.name, d.email, doctorPw]);
      const doc = await c.query(`INSERT INTO doctors (user_id, specialization, bio, fee, experience_years, rating, photo) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
        [u.rows[0].id, d.spec, d.bio, d.fee, d.exp, d.rating, d.photo]);
      const id = doc.rows[0].id; doctorIds.push(id);
      for (let day = 1; day <= 6; day++) { // Mon–Sat
        await c.query(`INSERT INTO availability (doctor_id, day_of_week, start_time, end_time) VALUES ($1,$2,'09:00','13:00')`, [id, day]);
        if (day !== 6) await c.query(`INSERT INTO availability (doctor_id, day_of_week, start_time, end_time) VALUES ($1,$2,'15:00','18:00')`, [id, day]);
      }
    }
    const pat = await c.query(`INSERT INTO users (name,email,phone,password_hash,role) VALUES ('Fatima Khan','patient@medislot.pk','+92 321 5550101',$1,'PATIENT') RETURNING id`, [await pw('Patient@123')]);
    const others = [];
    for (const [n, e] of [['Ali Raza', 'ali@example.pk'], ['Zainab Ahmed', 'zainab@example.pk'], ['Usman Tariq', 'usman@example.pk'], ['Hina Javed', 'hina@example.pk']]) {
      const r = await c.query(`INSERT INTO users (name,email,password_hash,role) VALUES ($1,$2,$3,'PATIENT') RETURNING id`, [n, e, await pw('Patient@123')]);
      others.push(r.rows[0].id);
    }

    // Demo bookings: a few upcoming (using real generated slots) and a few in the past
    const today = DateTime.now().setZone(CLINIC_TZ);
    const book = async (doctorId, patientId, dayOffset, pick, status = 'BOOKED', reason = 'Follow-up consultation') => {
      const date = today.plus({ days: dayOffset }).toISODate();
      const av = await c.query('SELECT day_of_week, start_time, end_time FROM availability WHERE doctor_id=$1', [doctorId]);
      const now = dayOffset < 0 ? today.plus({ days: dayOffset }).startOf('day').toJSDate() : new Date();
      const slots = generateSlots({ date, slotMinutes: 30, availability: av.rows, now }).filter((s) => s.available);
      const s = slots[pick % Math.max(slots.length, 1)];
      if (!s) { if (process.env.SEED_DEBUG) console.log('noslot', date, slots.length); return; }
      // booked a few days before the visit (never in the future)
      const createdAt = new Date(Math.min(Date.now() - 60000, new Date(s.start).getTime() - (1 + (pick % 4)) * 864e5));
      await c.query('SAVEPOINT b');
      await c.query(`INSERT INTO appointments (doctor_id, patient_id, start_at, end_at, status, reason, created_at) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [doctorId, patientId, s.start, s.end, status, reason, createdAt])
        .then(() => c.query('RELEASE SAVEPOINT b'))
        .catch((e) => { if (process.env.SEED_DEBUG) console.log('skip', date, e.message); return c.query('ROLLBACK TO SAVEPOINT b'); });
    };
    const P = pat.rows[0].id;
    await book(doctorIds[0], P, 2, 3);
    await book(doctorIds[1], P, 5, 1);
    await book(doctorIds[3], P, -6, 2, 'COMPLETED');
    await book(doctorIds[2], P, -20, 4, 'COMPLETED');
    await book(doctorIds[0], others[0], 1, 1);
    await book(doctorIds[0], others[1], 1, 5);
    await book(doctorIds[1], others[2], 3, 2);
    await book(doctorIds[2], others[3], 2, 6);
    await book(doctorIds[4], others[0], 4, 0);
    await book(doctorIds[3], others[1], -3, 3, 'COMPLETED');
    await book(doctorIds[5], others[3], -2, 1, 'CANCELLED');
    await book(doctorIds[0], others[2], -1, 2, 'NO_SHOW');
    // History for the analytics chart: past visits spread over the last two weeks
    const reasons = ['Routine check-up', 'Follow-up consultation', 'New symptoms', 'Lab results review', 'Prescription renewal'];
    let n = 0;
    for (let day = -13; day <= -1; day++) {
      for (let k = 0; k < 2 + (Math.abs(day * 7) % 3); k++) {
        const status = n % 9 === 0 ? 'CANCELLED' : n % 13 === 0 ? 'NO_SHOW' : 'COMPLETED';
        await book(doctorIds[n % doctorIds.length], [P, ...others][n % 5], day, n % 7, status, reasons[n % reasons.length]);
        n++;
      }
    }
    // A fuller upcoming week
    for (let day = 1; day <= 7; day++) {
      for (let k = 0; k < 2; k++) { await book(doctorIds[(day + k) % doctorIds.length], others[(day + k) % others.length], day, 2 + k * 3, 'BOOKED', reasons[(day + k) % reasons.length]); }
    }
    await c.query(`INSERT INTO notifications (user_id, title, body, channel) VALUES ($1,'Welcome to MediSlot','Your account is ready. Book a specialist any time — we’ll remind you before every visit.','EMAIL')`, [P]);
  });
  console.log('[seed] demo data created');
}

if (require.main === module) {
  seed().then(() => pool.end()).catch((e) => { console.error(e); process.exit(1); });
}
module.exports = seed;
