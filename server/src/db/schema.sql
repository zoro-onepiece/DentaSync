-- ============================================================================
-- DentaSync — Multi-Tenant Dental Clinic Management SaaS
-- PostgreSQL schema
--
-- Multi-tenancy model: shared database, shared schema, row-level isolation via
-- a `clinic_id` column present on every tenant-scoped table. Application-layer
-- middleware (middleware/tenant.js) enforces that every query is scoped to the
-- authenticated user's clinic_id.
-- ============================================================================

-- Run once per database. Safe to re-run: uses IF NOT EXISTS / CASCADE drops.

BEGIN;

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- for gen_random_uuid()

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
-- RBAC roles. Keep in sync with server/src/constants/roles.js — the app
-- authorizes against these exact strings.
--   SUPER_ADMIN   platform owner, crosses tenant boundaries
--   CLINIC_ADMIN  owns one clinic: staff, branches, settings, analytics
--   DOCTOR        own schedule, patient queue, consultations
--   RECEPTIONIST  front desk: check-in, walk-ins, billing
--   PATIENT       portal only: own appointments and invoices
DO $$ BEGIN
  CREATE TYPE user_role AS ENUM ('SUPER_ADMIN', 'CLINIC_ADMIN', 'DOCTOR', 'RECEPTIONIST', 'PATIENT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE appointment_status AS ENUM ('pending', 'booked', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show', 'rejected');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Upgrade path for databases created before the booking-approval workflow: the
-- CREATE TYPE above is skipped when the type already exists, so add the new
-- values explicitly. ADD VALUE IF NOT EXISTS is idempotent and safe to re-run.
ALTER TYPE appointment_status ADD VALUE IF NOT EXISTS 'pending';
ALTER TYPE appointment_status ADD VALUE IF NOT EXISTS 'rejected';

DO $$ BEGIN
  CREATE TYPE invoice_status AS ENUM ('draft', 'issued', 'paid', 'partial', 'void');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_method AS ENUM ('cash', 'card', 'insurance', 'transfer', 'other');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ---------------------------------------------------------------------------
-- clinics  (the TENANT root — every other table references this)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clinics (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  slug          TEXT NOT NULL UNIQUE,             -- used for public URLs / subdomains
  contact_email TEXT,
  contact_phone TEXT,
  -- Dynamic theming: branding colors loaded by the frontend as CSS variables
  theme         JSONB NOT NULL DEFAULT '{"primary":"#2563eb","secondary":"#0f766e","accent":"#f59e0b"}'::jsonb,
  logo_url      TEXT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- feature_flags  (modular per-clinic module toggles)
--   e.g. billing, ai_assistant, notifications, patient_portal
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS feature_flags (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id  UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  feature    TEXT NOT NULL,                       -- module key
  enabled    BOOLEAN NOT NULL DEFAULT FALSE,
  config     JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, feature)
);

-- ---------------------------------------------------------------------------
-- branches  (dynamic branch management from Admin dashboard)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS branches (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  address     TEXT,
  city        TEXT,
  phone       TEXT,
  latitude    DOUBLE PRECISION,                   -- for the public branch locator
  longitude   DOUBLE PRECISION,
  opening_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active   BOOLEAN NOT NULL DEFAULT TRUE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_branches_clinic ON branches(clinic_id);

-- ---------------------------------------------------------------------------
-- users  (Admin / Doctor / Receptionist / Patient — all scoped to a clinic)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id      UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  branch_id      UUID REFERENCES branches(id) ON DELETE SET NULL, -- primary/home branch
  role           user_role NOT NULL DEFAULT 'PATIENT',
  full_name      TEXT NOT NULL,
  email          TEXT NOT NULL,
  password_hash  TEXT NOT NULL,
  phone          TEXT,
  specialty      TEXT,                            -- for doctors
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  -- Email is GLOBALLY unique: login takes email + password only, so the clinic
  -- has to be derivable from the email alone. A person needing access to two
  -- clinics uses two addresses.
  UNIQUE (email)
);
CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_users_clinic_role ON users(clinic_id, role);

-- ---------------------------------------------------------------------------
-- patients  (patient profile — 1:1 optional link to a user login)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS patients (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id      UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  branch_id      UUID REFERENCES branches(id) ON DELETE SET NULL,
  user_id        UUID REFERENCES users(id) ON DELETE SET NULL, -- portal login (optional)
  full_name      TEXT NOT NULL,
  date_of_birth  DATE,
  gender         TEXT,
  phone          TEXT,
  email          TEXT,
  address        TEXT,
  medical_history JSONB NOT NULL DEFAULT '{}'::jsonb,
  allergies      TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id);

-- ---------------------------------------------------------------------------
-- services  (procedures a clinic offers; listed on the public site)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS services (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id     UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name          TEXT NOT NULL,
  description   TEXT,
  duration_min  INTEGER NOT NULL DEFAULT 30,
  price         NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_services_clinic ON services(clinic_id);

-- ---------------------------------------------------------------------------
-- appointments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id     UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  branch_id     UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  patient_id    UUID REFERENCES patients(id) ON DELETE SET NULL,
  doctor_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  service_id    UUID REFERENCES services(id) ON DELETE SET NULL,
  status        appointment_status NOT NULL DEFAULT 'booked',
  scheduled_at  TIMESTAMPTZ NOT NULL,
  duration_min  INTEGER NOT NULL DEFAULT 30,
  -- Guest bookings from the public site (before a patient record exists)
  guest_name    TEXT,
  guest_phone   TEXT,
  guest_email   TEXT,
  notes         TEXT,
  -- Reason attached to a status change (e.g. a rejection reason or reschedule note).
  status_reason TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_appts_clinic ON appointments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_appts_clinic_branch_date ON appointments(clinic_id, branch_id, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_appts_doctor_date ON appointments(doctor_id, scheduled_at);
-- Column added after initial release; keep re-runs of schema.sql working on older DBs.
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS status_reason TEXT;

-- ---------------------------------------------------------------------------
-- doctor_availability  (recurring weekly working hours per doctor + branch)
--   Drives the patient portal's real-time slot picker: a booking request must
--   fall inside one of these windows on the matching day-of-week.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS doctor_availability (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id    UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  doctor_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  branch_id    UUID NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  day_of_week  SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Sunday
  start_time   TIME NOT NULL,
  end_time     TIME NOT NULL,
  slot_minutes INTEGER NOT NULL DEFAULT 30,
  is_active    BOOLEAN NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (doctor_id, branch_id, day_of_week, start_time)
);
CREATE INDEX IF NOT EXISTS idx_availability_lookup ON doctor_availability(clinic_id, doctor_id, branch_id, day_of_week);

-- ---------------------------------------------------------------------------
-- consultations  (doctor's notes for a completed/in-progress appointment)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS consultations (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id      UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  patient_id     UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id      UUID REFERENCES users(id) ON DELETE SET NULL,
  diagnosis      TEXT,
  notes          TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_consultations_clinic ON consultations(clinic_id);

-- ---------------------------------------------------------------------------
-- prescriptions  (digital prescriptions, linked to a consultation)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS prescriptions (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id       UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  consultation_id UUID REFERENCES consultations(id) ON DELETE CASCADE,
  patient_id      UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id       UUID REFERENCES users(id) ON DELETE SET NULL,
  items           JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{drug, dosage, frequency, duration}]
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_prescriptions_clinic ON prescriptions(clinic_id);

-- ---------------------------------------------------------------------------
-- invoices  +  invoice_items  +  payments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS invoices (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id      UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  branch_id      UUID REFERENCES branches(id) ON DELETE SET NULL,
  patient_id     UUID REFERENCES patients(id) ON DELETE SET NULL,
  appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
  invoice_number TEXT NOT NULL,
  status         invoice_status NOT NULL DEFAULT 'draft',
  subtotal       NUMERIC(12,2) NOT NULL DEFAULT 0,
  tax            NUMERIC(12,2) NOT NULL DEFAULT 0,
  total          NUMERIC(12,2) NOT NULL DEFAULT 0,
  issued_at      TIMESTAMPTZ,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (clinic_id, invoice_number)
);
CREATE INDEX IF NOT EXISTS idx_invoices_clinic ON invoices(clinic_id);

CREATE TABLE IF NOT EXISTS invoice_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  invoice_id  UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  service_id  UUID REFERENCES services(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  quantity    INTEGER NOT NULL DEFAULT 1,
  unit_price  NUMERIC(12,2) NOT NULL DEFAULT 0,
  line_total  NUMERIC(12,2) NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_invoice_items_invoice ON invoice_items(invoice_id);

CREATE TABLE IF NOT EXISTS payments (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  clinic_id   UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  invoice_id  UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount      NUMERIC(12,2) NOT NULL,
  method      payment_method NOT NULL DEFAULT 'cash',
  reference   TEXT,
  paid_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  received_by UUID REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_clinic ON payments(clinic_id);

COMMIT;
