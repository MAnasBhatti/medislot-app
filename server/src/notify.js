/**
 * Notifications: email (SMTP via nodemailer), SMS (Twilio REST) and an in-app inbox.
 * If SMTP / Twilio credentials are not configured the message is still recorded in the
 * in-app inbox and the reminder is marked SIMULATED, so the flow works end-to-end in demos.
 */
const nodemailer = require('nodemailer');
const { query, pool } = require('./db');
const { fmtLocal } = require('./time');

const smtpReady = !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
const smsReady = !!(process.env.TWILIO_SID && process.env.TWILIO_TOKEN && process.env.TWILIO_FROM);

const transporter = smtpReady
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  : null;

const FROM = process.env.MAIL_FROM || 'MediSlot <no-reply@medislot.app>';

function emailHtml(title, body) {
  return `<div style="font-family:Arial,sans-serif;background:#F6F2EB;padding:32px">
    <div style="max-width:520px;margin:auto;background:#fff;border-radius:20px;padding:32px;border:1px solid #E6DFD3">
      <div style="font-family:Georgia,serif;font-size:22px;color:#0E3B34;margin-bottom:16px">MediSlot</div>
      <h2 style="font-family:Georgia,serif;font-weight:400;color:#12211F;margin:0 0 12px">${title}</h2>
      <p style="color:#5C6B67;line-height:1.6;margin:0">${body}</p>
    </div></div>`;
}

async function sendEmail(to, title, body) {
  if (!transporter) return 'SIMULATED';
  await transporter.sendMail({ from: FROM, to, subject: title, text: body, html: emailHtml(title, body) });
  return 'SENT';
}

async function sendSms(to, body) {
  if (!smsReady || !to) return 'SIMULATED';
  const auth = Buffer.from(`${process.env.TWILIO_SID}:${process.env.TWILIO_TOKEN}`).toString('base64');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${process.env.TWILIO_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio ${res.status}`);
  return 'SENT';
}

/** Record in-app + send email immediately (fire-and-forget safe). */
async function notifyUser(userId, title, body, { email = true } = {}) {
  await query('INSERT INTO notifications (user_id, title, body, channel) VALUES ($1,$2,$3,$4)', [userId, title, body, email ? 'EMAIL' : 'IN_APP']);
  if (!email) return;
  try {
    const { rows } = await query('SELECT email FROM users WHERE id=$1', [userId]);
    if (rows[0]) await sendEmail(rows[0].email, title, body);
  } catch (e) {
    console.error('[notify] email failed:', e.message);
  }
}

/** Queue 24h and 1h reminders (email always, SMS when the patient has a phone). */
async function scheduleReminders(client, appt, hasPhone) {
  const start = new Date(appt.start_at).getTime();
  const now = Date.now();
  for (const hours of [24, 1]) {
    const sendAt = new Date(start - hours * 3600 * 1000);
    if (sendAt.getTime() <= now) continue;
    await client.query('INSERT INTO reminders (appointment_id, channel, send_at) VALUES ($1,$2,$3)', [appt.id, 'EMAIL', sendAt]);
    if (hasPhone) await client.query('INSERT INTO reminders (appointment_id, channel, send_at) VALUES ($1,$2,$3)', [appt.id, 'SMS', sendAt]);
  }
}

const cancelReminders = (client, apptId) =>
  client.query(`UPDATE reminders SET status='CANCELLED' WHERE appointment_id=$1 AND status='PENDING'`, [apptId]);

/** Worker: every minute, send due reminders. SKIP LOCKED makes it safe with multiple instances. */
async function processDueReminders() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT r.id, r.channel, r.attempts, a.start_at, a.status AS appt_status, u.id AS user_id, u.email, u.phone, u.name,
              du.name AS doctor_name
         FROM reminders r
         JOIN appointments a ON a.id = r.appointment_id
         JOIN users u ON u.id = a.patient_id
         JOIN doctors d ON d.id = a.doctor_id
         JOIN users du ON du.id = d.user_id
        WHERE r.status = 'PENDING' AND r.send_at <= now()
        ORDER BY r.send_at LIMIT 50
        FOR UPDATE OF r SKIP LOCKED`);
    for (const r of rows) {
      if (r.appt_status !== 'BOOKED') {
        await client.query(`UPDATE reminders SET status='CANCELLED' WHERE id=$1`, [r.id]);
        continue;
      }
      const when = fmtLocal(r.start_at);
      const title = 'Appointment reminder';
      const body = `Hi ${r.name.split(' ')[0]}, this is a reminder of your appointment with ${r.doctor_name} on ${when}. Please arrive 10 minutes early.`;
      try {
        const status = r.channel === 'EMAIL' ? await sendEmail(r.email, title, body) : await sendSms(r.phone, `MediSlot: ${body}`);
        await client.query(`UPDATE reminders SET status=$2, sent_at=now(), attempts=attempts+1 WHERE id=$1`, [r.id, status]);
        await client.query('INSERT INTO notifications (user_id, title, body, channel) VALUES ($1,$2,$3,$4)', [r.user_id, title, body, r.channel]);
      } catch (e) {
        const failed = r.attempts + 1 >= 3;
        await client.query(
          `UPDATE reminders SET attempts=attempts+1, last_error=$2, status=$3, send_at = now() + interval '5 minutes' WHERE id=$1`,
          [r.id, e.message, failed ? 'FAILED' : 'PENDING']);
      }
    }
    await client.query('COMMIT');
    return rows.length;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('[reminders]', e.message);
    return 0;
  } finally {
    client.release();
  }
}

function startReminderWorker() {
  const tick = () => processDueReminders().catch(() => {});
  setTimeout(tick, 5000);
  return setInterval(tick, 60 * 1000);
}

module.exports = { notifyUser, scheduleReminders, cancelReminders, processDueReminders, startReminderWorker, smtpReady, smsReady };
