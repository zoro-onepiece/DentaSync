import { query } from '../config/db.js';
import { asyncHandler, ok } from '../utils/http.js';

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
