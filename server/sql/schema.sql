-- MediSlot schema (idempotent). Times are stored in UTC (timestamptz).
CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  phone         TEXT,
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('PATIENT','DOCTOR','ADMIN')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS doctors (
  id               SERIAL PRIMARY KEY,
  user_id          INT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  specialization   TEXT NOT NULL,
  bio              TEXT NOT NULL DEFAULT '',
  fee              INT  NOT NULL DEFAULT 2500,
  experience_years INT  NOT NULL DEFAULT 1,
  rating           NUMERIC(2,1) NOT NULL DEFAULT 4.8,
  photo            TEXT,
  slot_minutes     INT  NOT NULL DEFAULT 30 CHECK (slot_minutes BETWEEN 10 AND 120)
);

-- Weekly recurring working hours, in clinic local time
CREATE TABLE IF NOT EXISTS availability (
  id          SERIAL PRIMARY KEY,
  doctor_id   INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday
  start_time  TIME NOT NULL,
  end_time    TIME NOT NULL,
  CHECK (end_time > start_time)
);

CREATE TABLE IF NOT EXISTS time_off (
  id        SERIAL PRIMARY KEY,
  doctor_id INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  start_at  TIMESTAMPTZ NOT NULL,
  end_at    TIMESTAMPTZ NOT NULL,
  reason    TEXT,
  CHECK (end_at > start_at)
);

CREATE TABLE IF NOT EXISTS appointments (
  id           SERIAL PRIMARY KEY,
  doctor_id    INT NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
  patient_id   INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_at     TIMESTAMPTZ NOT NULL,
  end_at       TIMESTAMPTZ NOT NULL,
  status       TEXT NOT NULL DEFAULT 'BOOKED' CHECK (status IN ('BOOKED','CANCELLED','COMPLETED','NO_SHOW')),
  reason       TEXT,
  notes        TEXT,
  cancelled_by INT REFERENCES users(id),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_at > start_at)
);

-- The database itself refuses two overlapping BOOKED appointments for one doctor
DO $$ BEGIN
  ALTER TABLE appointments ADD CONSTRAINT no_double_booking
    EXCLUDE USING gist (doctor_id WITH =, tstzrange(start_at, end_at) WITH &&) WHERE (status = 'BOOKED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

-- A patient can't hold two overlapping bookings either
DO $$ BEGIN
  ALTER TABLE appointments ADD CONSTRAINT no_patient_overlap
    EXCLUDE USING gist (patient_id WITH =, tstzrange(start_at, end_at) WITH &&) WHERE (status = 'BOOKED');
EXCEPTION WHEN duplicate_object OR duplicate_table THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS idx_appt_doctor_start ON appointments (doctor_id, start_at);
CREATE INDEX IF NOT EXISTS idx_appt_patient ON appointments (patient_id, start_at);

CREATE TABLE IF NOT EXISTS reminders (
  id             SERIAL PRIMARY KEY,
  appointment_id INT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  channel        TEXT NOT NULL CHECK (channel IN ('EMAIL','SMS')),
  send_at        TIMESTAMPTZ NOT NULL,
  sent_at        TIMESTAMPTZ,
  status         TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','SENT','SIMULATED','FAILED','CANCELLED')),
  attempts       INT NOT NULL DEFAULT 0,
  last_error     TEXT
);
CREATE INDEX IF NOT EXISTS idx_reminders_due ON reminders (status, send_at);

-- In-app inbox: every email/SMS is also recorded here so users always see it
CREATE TABLE IF NOT EXISTS notifications (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  channel    TEXT NOT NULL DEFAULT 'IN_APP',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at    TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         SERIAL PRIMARY KEY,
  user_id    INT,
  action     TEXT NOT NULL,
  entity     TEXT NOT NULL,
  entity_id  INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Site images (photos) stored in the database and served by the API
CREATE TABLE IF NOT EXISTS media (
  name       TEXT PRIMARY KEY,
  mime       TEXT NOT NULL,
  data       BYTEA NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
