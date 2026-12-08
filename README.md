# MediSlot: Doctor Appointment Booking System

Patients book time slots, doctors manage their schedules, and the admin sees every booking.

**Stack:** React 18 + Vite + Tailwind (frontend, Vercel) · Node.js + Express (API, Render) · PostgreSQL (Render)

**Live site:** https://medislot-delta.vercel.app · **API:** https://medislot-api-qg0i.onrender.com/api/health

## Demo video

https://github.com/user-attachments/assets/7d4456fa-4af4-4ee5-8aa3-51d9c3160ded

> A 1.5-minute walkthrough: landing page, live slot booking, patient dashboard, doctor portal, admin console and mobile view.

## Features

- **Role-based login** for patients, doctors and admins. JWT auth, bcrypt passwords, and every rule enforced on the server.
- **Live slot availability.** Slots are generated on request from weekly hours, minus leave, minus booked appointments, minus past or too-soon times.
- **No double bookings.** A PostgreSQL `EXCLUDE USING gist` constraint on `(doctor_id, tstzrange(start_at, end_at))` and a transaction in the booking API mean that when 10 people try one slot at once, exactly one succeeds and the other nine get a friendly HTTP 409.
- **Reminders:** confirmation email, plus email/SMS reminders 24 hours and 1 hour before each visit (background worker, retries with `SKIP LOCKED`). Every message also lands in an in-app inbox. SMTP and Twilio are optional; without them, delivery is simulated.
- **Booking history:** upcoming and past visits, cancel (up to 2 hours before), reschedule, and the doctor's visit notes.
- **Doctor portal:** day schedule, mark visits completed or no-show, visit notes, weekly hours editor, leave manager.
- **Admin console:** stats and a 14-day chart, all appointments (filter, search, paginate, cancel), doctor onboarding and schedules, user enable/disable, and front-desk booking for a patient.
- **Timezones:** every instant is stored in UTC (`timestamptz`) and shown in clinic time (`Asia/Karachi`).

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Patient | patient@medislot.pk | Patient@123 |
| Doctor | imran@medislot.pk | Doctor@123 |
| Admin | admin@medislot.pk | Admin@123 |

## Run locally

```bash
# API
cd server && cp .env.example .env   # set DATABASE_URL
npm install && npm start             # migrates, seeds, listens on :4000
npm test                             # slot-engine unit tests

# Web
cd client && npm install
VITE_API_URL=http://localhost:4000 npm run dev
```

## Project structure

```
server/  sql/schema.sql · src/{index,auth,db,time,slots,notify,seed}.js · src/routes/*
client/  src/{pages,dashboard,components,lib}
```

The UI was designed first in Figma (design tokens, components, landing, booking and dashboard screens) and implemented from that design: Fraunces + Manrope type, and a 60-30-10 palette of ivory, pine and terracotta.
