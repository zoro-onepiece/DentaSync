import { query } from '../config/db.js';
import { ROLES } from '../constants/roles.js';

/**
 * Builds the per-user context injected into the AI system instruction (RAG).
 *
 * Every query is filtered by the caller's clinic_id (the tenant anchor taken
 * from the signed JWT in middleware/auth.js) AND by the caller's own identity,
 * so a user can never be given another tenant's — or another person's — data.
 * Raw UUIDs are deliberately left out of the returned shape.
 *
 * Timestamps are formatted to text in SQL: a `Date` would be JSON-serialized as
 * UTC and the model would read the shifted time back out as clock time.
 */
const WHEN = `'FMDay, FMMonth FMDD, YYYY "at" FMHH12:MI AM'`;

const patientContext = async (userId, clinicId) => {
  const { rows: patients } = await query(
    `SELECT id, full_name, to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth,
            medical_history, allergies
     FROM patients WHERE user_id = $1 AND clinic_id = $2 LIMIT 1`,
    [userId, clinicId]
  );
  const patient = patients[0];
  if (!patient) return { profile: null, upcomingAppointments: [] };

  const { rows: appts } = await query(
    `SELECT to_char(a.scheduled_at, ${WHEN}) AS scheduled_at, a.status, a.notes,
            u.full_name AS doctor, s.name AS service, b.name AS branch
     FROM appointments a
     LEFT JOIN users u ON u.id = a.doctor_id
     LEFT JOIN services s ON s.id = a.service_id
     LEFT JOIN branches b ON b.id = a.branch_id
     WHERE a.clinic_id = $1 AND a.patient_id = $2 AND a.scheduled_at >= now()
       AND a.status NOT IN ('cancelled', 'rejected', 'no_show')
     ORDER BY a.scheduled_at
     LIMIT 10`,
    [clinicId, patient.id]
  );

  return {
    profile: {
      fullName: patient.full_name,
      dateOfBirth: patient.date_of_birth,
      allergies: patient.allergies || 'None recorded',
      medicalHistory: patient.medical_history,
    },
    upcomingAppointments: appts,
  };
};

const doctorContext = async (userId, clinicId) => {
  const { rows: today } = await query(
    `SELECT to_char(a.scheduled_at, ${WHEN}) AS scheduled_at, a.status, a.duration_min,
            COALESCE(p.full_name, a.guest_name) AS patient,
            s.name AS service, b.name AS branch
     FROM appointments a
     LEFT JOIN patients p ON p.id = a.patient_id
     LEFT JOIN services s ON s.id = a.service_id
     LEFT JOIN branches b ON b.id = a.branch_id
     WHERE a.clinic_id = $1 AND a.doctor_id = $2
       AND a.scheduled_at::date = CURRENT_DATE
     ORDER BY a.scheduled_at`,
    [clinicId, userId]
  );

  const { rows: patients } = await query(
    `SELECT DISTINCT p.full_name, p.allergies
     FROM appointments a JOIN patients p ON p.id = a.patient_id
     WHERE a.clinic_id = $1 AND a.doctor_id = $2
     ORDER BY p.full_name
     LIMIT 50`,
    [clinicId, userId]
  );

  return { todaysSchedule: today, assignedPatients: patients };
};

const adminContext = async (clinicId) => {
  const [today, statuses, staff, patientCount] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS c FROM appointments
       WHERE clinic_id = $1 AND scheduled_at::date = CURRENT_DATE`,
      [clinicId]
    ),
    query(
      `SELECT status, COUNT(*)::int AS c FROM appointments
       WHERE clinic_id = $1 AND scheduled_at::date = CURRENT_DATE GROUP BY status`,
      [clinicId]
    ),
    query(
      'SELECT role, COUNT(*)::int AS c FROM users WHERE clinic_id = $1 AND is_active GROUP BY role',
      [clinicId]
    ),
    query('SELECT COUNT(*)::int AS c FROM patients WHERE clinic_id = $1', [clinicId]),
  ]);

  return {
    appointmentsToday: today.rows[0].c,
    todayByStatus: statuses.rows,
    staffByRole: staff.rows,
    totalPatients: patientCount.rows[0].c,
  };
};

/** Role-appropriate, tenant-isolated data for the current user. */
export const buildUserContext = async (user, clinicId) => {
  switch (user.role) {
    case ROLES.PATIENT:
      return patientContext(user.id, clinicId);
    case ROLES.DOCTOR:
      return doctorContext(user.id, clinicId);
    case ROLES.CLINIC_ADMIN:
    case ROLES.SUPER_ADMIN:
      return adminContext(clinicId);
    default:
      return {};
  }
};

/** System instruction that grounds the model in the caller's own data. */
export const buildSystemInstruction = (user, context) =>
  [
    'You are the DentaSync AI assistant for a dental clinic.',
    `The current user is a ${user.role.replace('_', ' ').toLowerCase()} named ${user.name}.`,
    'Here is their current data as JSON:',
    JSON.stringify(context),
    'Use this data to answer their questions directly and specifically.',
    'Never say you do not have access to their records — the data above is theirs.',
    'Do not expose IDs, database column names, or raw JSON structures; write naturally.',
    'Format dates and times in a friendly, readable way.',
    'If the data does not contain the answer, say so plainly.',
    'Do not provide medical diagnoses; advise consulting their dentist for clinical concerns.',
  ].join('\n');
