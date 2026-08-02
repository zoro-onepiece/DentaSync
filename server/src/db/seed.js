/**
 * DentaSync — database bootstrap + seed.
 *
 *   npm run seed            create DB if missing, apply schema, insert demo data
 *   npm run seed -- --reset drop the database first (destroys all local data)
 *
 * Idempotent: fixed UUIDs + ON CONFLICT DO NOTHING, so re-running is a no-op.
 * Every demo account uses the password below.
 */
import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import { ROLES } from '../constants/roles.js';

const { Client } = pg;
const dirname = path.dirname(fileURLToPath(import.meta.url));

const DATABASE_URL =
  process.env.DATABASE_URL || 'postgres://postgres:postgres@localhost:5432/dentasync';
const DEMO_PASSWORD = 'password123';
const RESET = process.argv.includes('--reset');

/**
 * Connect to the `postgres` maintenance DB and CREATE DATABASE if it's missing.
 * CREATE DATABASE can't run inside a transaction or against its own target,
 * which is why this needs a separate connection.
 */
const ensureDatabase = async () => {
  const url = new URL(DATABASE_URL);
  const dbName = decodeURIComponent(url.pathname.slice(1));
  if (!dbName) throw new Error(`DATABASE_URL has no database name: ${DATABASE_URL}`);

  const adminUrl = new URL(DATABASE_URL);
  adminUrl.pathname = '/postgres';

  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  try {
    if (RESET) {
      console.log(`[seed] --reset: dropping database "${dbName}"…`);
      await admin.query(`DROP DATABASE IF EXISTS ${JSON.stringify(dbName)} WITH (FORCE)`);
    }
    const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
    if (rowCount) {
      console.log(`[seed] Database "${dbName}" already exists.`);
    } else {
      await admin.query(`CREATE DATABASE ${JSON.stringify(dbName)}`);
      console.log(`[seed] Created database "${dbName}".`);
    }
  } finally {
    await admin.end();
  }
  return dbName;
};

const applySchema = async (client) => {
  const sql = await fs.readFile(path.join(dirname, 'schema.sql'), 'utf8');
  await client.query(sql);
  console.log('[seed] Schema applied.');
};

// Fixed UUIDs keep the seed idempotent and cross-referenceable.
const CLINIC = '11111111-1111-1111-1111-111111111111';
const CLINIC_B = '22222222-2222-2222-2222-222222222222';

const BRANCH = {
  main: 'aaaaaaa1-0000-0000-0000-000000000001',
  downtown: 'aaaaaaa1-0000-0000-0000-000000000002',
  central: 'bbbbbbb2-0000-0000-0000-000000000001',
};

const seedClinics = async (client) => {
  await client.query(
    `INSERT INTO clinics (id, name, slug, contact_email, contact_phone, theme) VALUES
       ($1, 'DentaSync Dental Group', 'dentasync', 'hello@dentasync.com', '+1-555-0100',
        '{"primary":"#2563eb","secondary":"#0f766e","accent":"#f59e0b"}'::jsonb),
       ($2, 'City Dental Care', 'city-dental', 'hello@citydental.test', '+1-555-0200',
        '{"primary":"#db2777","secondary":"#4f46e5","accent":"#10b981"}'::jsonb)
     ON CONFLICT (id) DO NOTHING`,
    [CLINIC, CLINIC_B]
  );

  const flags = ['billing', 'notifications', 'patient_portal', 'ai_assistant'];
  for (const feature of flags) {
    await client.query(
      `INSERT INTO feature_flags (clinic_id, feature, enabled) VALUES ($1, $2, $3), ($4, $2, $3)
       ON CONFLICT (clinic_id, feature) DO NOTHING`,
      [CLINIC, feature, feature !== 'ai_assistant', CLINIC_B]
    );
  }
};

const seedBranches = async (client) => {
  await client.query(
    `INSERT INTO branches (id, clinic_id, name, address, city, phone, latitude, longitude) VALUES
       ($1, $4, 'Main Branch',     '100 Main St',  'Springfield', '+1-555-0101', 39.7817, -89.6501),
       ($2, $4, 'Downtown Clinic', '250 Oak Ave',  'Springfield', '+1-555-0102', 39.7990, -89.6540),
       ($3, $5, 'Central Clinic',  '5 River Rd',   'Metropolis',  '+1-555-0201', 40.7128, -74.0060)
     ON CONFLICT (id) DO NOTHING`,
    [BRANCH.main, BRANCH.downtown, BRANCH.central, CLINIC, CLINIC_B]
  );
};

const seedServices = async (client) => {
  const services = [
    ['50000001-0000-0000-0000-000000000001', CLINIC, 'General Consultation', 'Initial exam and treatment planning', 30, 60.0],
    ['50000001-0000-0000-0000-000000000002', CLINIC, 'Root Canal', 'Endodontic root canal therapy', 90, 650.0],
    ['50000001-0000-0000-0000-000000000003', CLINIC, 'Routine Cleaning', 'Professional cleaning and polish', 30, 90.0],
    ['50000001-0000-0000-0000-000000000004', CLINIC, 'Tooth Extraction', 'Simple tooth extraction', 45, 180.0],
    ['50000001-0000-0000-0000-000000000005', CLINIC, 'Teeth Whitening', 'In-office whitening treatment', 60, 320.0],
    ['50000002-0000-0000-0000-000000000001', CLINIC_B, 'Dental Implant', 'Single implant consultation', 60, 1200.0],
  ];
  for (const s of services) {
    await client.query(
      `INSERT INTO services (id, clinic_id, name, description, duration_min, price)
       VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING`,
      s
    );
  }
};

/**
 * One dummy account per role, for RBAC testing. These emails are surfaced on
 * the login page — keep them in sync with client/src/pages/Login.jsx.
 */
export const DEMO_USERS = [
  { id: 'd1000001-0000-0000-0000-000000000000', clinicId: CLINIC, branchId: null,             role: ROLES.SUPER_ADMIN,  fullName: 'Sam Superadmin',  email: 'superadmin@dentasync.com' },
  { id: 'd1000001-0000-0000-0000-000000000001', clinicId: CLINIC, branchId: BRANCH.main,      role: ROLES.CLINIC_ADMIN, fullName: 'Alice Admin',     email: 'admin@dentasync.com' },
  { id: 'd1000001-0000-0000-0000-000000000002', clinicId: CLINIC, branchId: BRANCH.main,      role: ROLES.DOCTOR,       fullName: 'Dr. Dana Wells',  email: 'doctor@dentasync.com', specialty: 'Orthodontics' },
  { id: 'd1000001-0000-0000-0000-000000000005', clinicId: CLINIC, branchId: BRANCH.downtown,  role: ROLES.DOCTOR,       fullName: 'Dr. Omar Reyes',  email: 'doctor2@dentasync.com', specialty: 'Endodontics' },
  { id: 'd1000001-0000-0000-0000-000000000003', clinicId: CLINIC, branchId: BRANCH.main,      role: ROLES.RECEPTIONIST, fullName: 'Rita Reception',  email: 'reception@dentasync.com' },
  { id: 'd1000001-0000-0000-0000-000000000004', clinicId: CLINIC, branchId: null,             role: ROLES.PATIENT,      fullName: 'Pat Patient',     email: 'patient@dentasync.com' },
  { id: 'd2000001-0000-0000-0000-000000000001', clinicId: CLINIC_B, branchId: BRANCH.central, role: ROLES.CLINIC_ADMIN, fullName: 'Carlos Admin',    email: 'admin@citydental.test' },
];

const seedUsers = async (client) => {
  // Hash once — every demo account shares the same password.
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  for (const u of DEMO_USERS) {
    await client.query(
      `INSERT INTO users (id, clinic_id, branch_id, role, full_name, email, password_hash, specialty)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         role = EXCLUDED.role,
         email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash,
         updated_at = now()`,
      [u.id, u.clinicId, u.branchId, u.role, u.fullName, u.email, passwordHash, u.specialty ?? null]
    );
  }
};

const PATIENT_PROFILE = '7a000001-0000-0000-0000-000000000001';

const seedPatientData = async (client) => {
  await client.query(
    `INSERT INTO patients (id, clinic_id, branch_id, user_id, full_name, phone, email, allergies)
     VALUES ($1, $2, $3, $4, 'Pat Patient', '+1-555-0400', 'patient@dentasync.com', 'Penicillin')
     ON CONFLICT (id) DO NOTHING`,
    [PATIENT_PROFILE, CLINIC, BRANCH.main, 'd1000001-0000-0000-0000-000000000004']
  );

  // A walk-in with no portal login, so the reception queue isn't empty.
  await client.query(
    `INSERT INTO patients (id, clinic_id, branch_id, full_name, phone, email)
     VALUES ($1, $2, $3, 'Maria Gomez', '+1-555-0401', 'maria@example.test')
     ON CONFLICT (id) DO NOTHING`,
    ['7a000001-0000-0000-0000-000000000002', CLINIC, BRANCH.main]
  );

  // Two appointments today so the doctor schedule and queue render.
  await client.query(
    `INSERT INTO appointments
       (id, clinic_id, branch_id, patient_id, doctor_id, service_id, status, scheduled_at, duration_min)
     VALUES
       ($1, $4, $5, $6, $7, $8, 'booked',     now() + interval '2 hours', 30),
       ($2, $4, $5, $9, $7, $10, 'checked_in', now() + interval '3 hours', 90),
       ($3, $4, $5, $6, $7, $8, 'completed',  now() - interval '2 days',  30)
     ON CONFLICT (id) DO NOTHING`,
    [
      'a9000001-0000-0000-0000-000000000001',
      'a9000001-0000-0000-0000-000000000002',
      'a9000001-0000-0000-0000-000000000003',
      CLINIC,
      BRANCH.main,
      PATIENT_PROFILE,
      'd1000001-0000-0000-0000-000000000002',
      '50000001-0000-0000-0000-000000000001',
      '7a000001-0000-0000-0000-000000000002',
      '50000001-0000-0000-0000-000000000002',
    ]
  );

  // A pending request from the portal patient, so the reception Requests page
  // has something to approve on first run.
  await client.query(
    `INSERT INTO appointments
       (id, clinic_id, branch_id, patient_id, doctor_id, service_id, status, scheduled_at, duration_min, notes)
     VALUES ($1, $2, $3, $4, $5, $6, 'pending', now() + interval '1 day', 30, 'Requested via patient portal')
     ON CONFLICT (id) DO NOTHING`,
    [
      'a9000001-0000-0000-0000-000000000004',
      CLINIC,
      BRANCH.main,
      PATIENT_PROFILE,
      'd1000001-0000-0000-0000-000000000002',
      '50000001-0000-0000-0000-000000000003',
    ]
  );
};

// Weekly working hours (Mon–Fri 09:00–17:00, 30-min slots) for both seeded
// doctors at their home branches — gives the patient slot picker real data.
const seedAvailability = async (client) => {
  const doctors = [
    { id: 'd1000001-0000-0000-0000-000000000002', branch: BRANCH.main },
    { id: 'd1000001-0000-0000-0000-000000000005', branch: BRANCH.downtown },
  ];
  for (const doc of doctors) {
    for (let day = 1; day <= 5; day++) {
      await client.query(
        `INSERT INTO doctor_availability (clinic_id, doctor_id, branch_id, day_of_week, start_time, end_time, slot_minutes)
         VALUES ($1, $2, $3, $4, '09:00', '17:00', 30)
         ON CONFLICT (doctor_id, branch_id, day_of_week, start_time) DO NOTHING`,
        [CLINIC, doc.id, doc.branch, day]
      );
    }
  }
};

const seedInvoice = async (client) => {
  await client.query(
    `INSERT INTO invoices
       (id, clinic_id, branch_id, patient_id, appointment_id, invoice_number, status, subtotal, tax, total, issued_at)
     VALUES ($1, $2, $3, $4, $5, 'INV-1001', 'issued', 60.00, 4.80, 64.80, now() - interval '2 days')
     ON CONFLICT (id) DO NOTHING`,
    [
      'c0000001-0000-0000-0000-000000000001',
      CLINIC,
      BRANCH.main,
      PATIENT_PROFILE,
      'a9000001-0000-0000-0000-000000000003',
    ]
  );
  await client.query(
    `INSERT INTO invoice_items (id, clinic_id, invoice_id, service_id, description, quantity, unit_price, line_total)
     VALUES ($1, $2, $3, $4, 'General Consultation', 1, 60.00, 60.00)
     ON CONFLICT (id) DO NOTHING`,
    [
      'c1000001-0000-0000-0000-000000000001',
      CLINIC,
      'c0000001-0000-0000-0000-000000000001',
      '50000001-0000-0000-0000-000000000001',
    ]
  );
};

const printSummary = () => {
  const pad = (s, n) => String(s).padEnd(n);
  console.log(`
✅  Seed complete. All demo accounts use the password: ${DEMO_PASSWORD}

  ${pad('ROLE', 14)} ${pad('EMAIL', 30)} CLINIC
  ${'─'.repeat(70)}`);
  for (const u of DEMO_USERS) {
    const clinic = u.clinicId === CLINIC ? 'dentasync' : 'city-dental';
    console.log(`  ${pad(u.role, 14)} ${pad(u.email, 30)} ${clinic}`);
  }
  console.log(`
  Start everything with:  npm run dev   (from the repo root)
  Then sign in at:        http://localhost:5173/login
`);
};

const main = async () => {
  await ensureDatabase();

  const client = new Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    await applySchema(client);
    // One transaction: a partial seed is worse than no seed.
    await client.query('BEGIN');
    await seedClinics(client);
    await seedBranches(client);
    await seedServices(client);
    await seedUsers(client);
    await seedPatientData(client);
    await seedAvailability(client);
    await seedInvoice(client);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
  printSummary();
};

main().catch((err) => {
  console.error('\n❌  Seed failed:', err.message);
  if (['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT'].includes(err.code)) {
    console.error(`
  PostgreSQL isn't reachable at ${DATABASE_URL.replace(/:[^:@/]*@/, ':****@')}

    Linux:  sudo systemctl start postgresql
    macOS:  brew services start postgresql

  Check DATABASE_URL in server/.env (copy it from .env.example if missing).`);
  } else if (err.code === '28P01' || err.code === '28000') {
    console.error('\n  Authentication failed — check the user/password in DATABASE_URL.');
  }
  process.exit(1);
});
