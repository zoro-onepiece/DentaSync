import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { ROLES } from '../constants/roles.js';

const bookingSchema = z.object({
  branchId: z.string().uuid(),
  serviceId: z.string().uuid().optional(),
  doctorId: z.string().uuid().optional(),
  patientId: z.string().uuid().optional(),
  scheduledAt: z.string(),
  durationMin: z.number().int().positive().optional(),
  notes: z.string().optional(),
});

const guestBookingSchema = z.object({
  clinicSlug: z.string().min(1),
  branchId: z.string().uuid(),
  serviceId: z.string().uuid().optional(),
  scheduledAt: z.string(),
  guestName: z.string().min(1),
  guestPhone: z.string().min(1),
  guestEmail: z.string().email().optional(),
  notes: z.string().optional(),
});

// GET /api/appointments — tenant-scoped, filterable by date/branch/doctor/status
export const listAppointments = asyncHandler(async (req, res) => {
  const params = [req.clinicId];
  let sql = `
    SELECT a.*, p.full_name AS patient_name, u.full_name AS doctor_name, s.name AS service_name, b.name AS branch_name
    FROM appointments a
    LEFT JOIN patients p ON p.id = a.patient_id
    LEFT JOIN users u ON u.id = a.doctor_id
    LEFT JOIN services s ON s.id = a.service_id
    LEFT JOIN branches b ON b.id = a.branch_id
    WHERE a.clinic_id = $1`;

  // Doctors only see their own schedule.
  if (req.user.role === ROLES.DOCTOR) {
    params.push(req.user.id);
    sql += ` AND a.doctor_id = $${params.length}`;
  }
  if (req.query.branchId) {
    params.push(req.query.branchId);
    sql += ` AND a.branch_id = $${params.length}`;
  }
  if (req.query.status) {
    params.push(req.query.status);
    sql += ` AND a.status = $${params.length}`;
  }
  if (req.query.date) {
    params.push(req.query.date);
    sql += ` AND a.scheduled_at::date = $${params.length}::date`;
  }
  sql += ' ORDER BY a.scheduled_at ASC LIMIT 500';

  const { rows } = await query(sql, params);
  return ok(res, { appointments: rows });
});

// POST /api/appointments — staff create appointment
export const createAppointment = asyncHandler(async (req, res) => {
  const a = bookingSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO appointments (clinic_id, branch_id, patient_id, doctor_id, service_id, scheduled_at, duration_min, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [req.clinicId, a.branchId, a.patientId ?? null, a.doctorId ?? null, a.serviceId ?? null, a.scheduledAt, a.durationMin ?? 30, a.notes ?? null]
  );
  return ok(res, { appointment: rows[0] }, 201);
});

const statusSchema = z.object({
  status: z.enum(['pending', 'booked', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show', 'rejected']),
  reason: z.string().optional(),
  scheduledAt: z.string().optional(), // set to reschedule while approving
});

// PATCH /api/appointments/:id/status — queue management / check-in / approve / reject
export const updateStatus = asyncHandler(async (req, res) => {
  const { status, reason, scheduledAt } = statusSchema.parse(req.body);
  const { rows } = await query(
    `UPDATE appointments SET
       status = $3,
       status_reason = COALESCE($4, status_reason),
       scheduled_at = COALESCE($5, scheduled_at),
       updated_at = now()
     WHERE id = $1 AND clinic_id = $2 RETURNING *`,
    [req.params.id, req.clinicId, status, reason ?? null, scheduledAt ?? null]
  );
  if (!rows[0]) throw new HttpError(404, 'Appointment not found.');
  return ok(res, { appointment: rows[0] });
});

// POST /api/appointments/guest — PUBLIC guest booking from the landing page
export const guestBooking = asyncHandler(async (req, res) => {
  const g = guestBookingSchema.parse(req.body);
  const clinic = await query('SELECT id FROM clinics WHERE slug = $1 AND is_active = TRUE', [g.clinicSlug]);
  if (!clinic.rows[0]) throw new HttpError(404, 'Clinic not found.');
  const clinicId = clinic.rows[0].id;

  // Ensure the branch belongs to this clinic (tenant safety on a public route).
  const branch = await query('SELECT 1 FROM branches WHERE id = $1 AND clinic_id = $2', [g.branchId, clinicId]);
  if (!branch.rowCount) throw new HttpError(400, 'Invalid branch for this clinic.');

  const { rows } = await query(
    `INSERT INTO appointments (clinic_id, branch_id, service_id, scheduled_at, guest_name, guest_phone, guest_email, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id, status, scheduled_at`,
    [clinicId, g.branchId, g.serviceId ?? null, g.scheduledAt, g.guestName, g.guestPhone, g.guestEmail ?? null, g.notes ?? null]
  );
  return ok(res, { appointment: rows[0] }, 201);
});
