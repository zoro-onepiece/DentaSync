import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { ROLES } from '../constants/roles.js';

// Resolves the patient profile linked to the logged-in portal user (tenant-scoped).
const getMyPatient = async (userId, clinicId) => {
  const { rows } = await query(
    'SELECT * FROM patients WHERE user_id = $1 AND clinic_id = $2 LIMIT 1',
    [userId, clinicId]
  );
  return rows[0] || null;
};

// GET /api/portal/me — the patient's own profile + medical history
export const myProfile = asyncHandler(async (req, res) => {
  const patient = await getMyPatient(req.user.id, req.clinicId);
  return ok(res, { patient });
});

// GET /api/portal/appointments — only the patient's own appointments
export const myAppointments = asyncHandler(async (req, res) => {
  const patient = await getMyPatient(req.user.id, req.clinicId);
  if (!patient) return ok(res, { appointments: [] });
  const { rows } = await query(
    `SELECT a.*, u.full_name AS doctor_name, s.name AS service_name, b.name AS branch_name
     FROM appointments a
     LEFT JOIN users u ON u.id = a.doctor_id
     LEFT JOIN services s ON s.id = a.service_id
     LEFT JOIN branches b ON b.id = a.branch_id
     WHERE a.clinic_id = $1 AND a.patient_id = $2
     ORDER BY a.scheduled_at DESC LIMIT 200`,
    [req.clinicId, patient.id]
  );
  return ok(res, { appointments: rows });
});

// GET /api/portal/invoices — only the patient's own invoices
export const myInvoices = asyncHandler(async (req, res) => {
  const patient = await getMyPatient(req.user.id, req.clinicId);
  if (!patient) return ok(res, { invoices: [] });
  const { rows } = await query(
    'SELECT * FROM invoices WHERE clinic_id = $1 AND patient_id = $2 ORDER BY created_at DESC LIMIT 200',
    [req.clinicId, patient.id]
  );
  return ok(res, { invoices: rows });
});

// GET /api/portal/booking-options — branches, doctors and services the patient can
// pick from when booking. Patients can't reach the staff-only /users or /branches
// admin endpoints, so this one call feeds the whole booking form.
export const bookingOptions = asyncHandler(async (req, res) => {
  const [branches, doctors, services] = await Promise.all([
    query('SELECT id, name FROM branches WHERE clinic_id = $1 AND is_active = TRUE ORDER BY name', [req.clinicId]),
    query(
      `SELECT id, full_name, specialty, branch_id FROM users
       WHERE clinic_id = $1 AND role = $2 AND is_active = TRUE ORDER BY full_name`,
      [req.clinicId, ROLES.DOCTOR]
    ),
    query('SELECT id, name, duration_min FROM services WHERE clinic_id = $1 AND is_active = TRUE ORDER BY name', [req.clinicId]),
  ]);
  return ok(res, { branches: branches.rows, doctors: doctors.rows, services: services.rows });
});

const bookSchema = z.object({
  branchId: z.string().uuid(),
  doctorId: z.string().uuid(),
  serviceId: z.string().uuid().optional(),
  scheduledAt: z.string(),
  notes: z.string().optional(),
});

// POST /api/portal/appointments — patient requests an appointment (status: pending)
export const bookAppointment = asyncHandler(async (req, res) => {
  const patient = await getMyPatient(req.user.id, req.clinicId);
  if (!patient) throw new HttpError(404, 'No patient profile is linked to your account.');
  const b = bookSchema.parse(req.body);

  // Guard against double-booking the same doctor slot.
  const clash = await query(
    `SELECT 1 FROM appointments
     WHERE clinic_id = $1 AND doctor_id = $2 AND scheduled_at = $3
       AND status IN ('pending', 'booked', 'checked_in', 'in_progress')`,
    [req.clinicId, b.doctorId, b.scheduledAt]
  );
  if (clash.rowCount) throw new HttpError(409, 'That time slot has just been taken. Please pick another.');

  const service = b.serviceId
    ? await query('SELECT duration_min FROM services WHERE id = $1 AND clinic_id = $2', [b.serviceId, req.clinicId])
    : null;
  const durationMin = service?.rows[0]?.duration_min ?? 30;

  const { rows } = await query(
    `INSERT INTO appointments (clinic_id, branch_id, patient_id, doctor_id, service_id, status, scheduled_at, duration_min, notes)
     VALUES ($1, $2, $3, $4, $5, 'pending', $6, $7, $8) RETURNING *`,
    [req.clinicId, b.branchId, patient.id, b.doctorId, b.serviceId ?? null, b.scheduledAt, durationMin, b.notes ?? null]
  );
  return ok(res, { appointment: rows[0] }, 201);
});
