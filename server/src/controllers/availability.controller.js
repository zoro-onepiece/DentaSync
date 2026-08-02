import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { ROLES } from '../constants/roles.js';

// "HH:MM" or "HH:MM:SS"
const timeStr = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'must be HH:MM');

const ruleSchema = z.object({
  doctorId: z.string().uuid().optional(),
  branchId: z.string().uuid(),
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: timeStr,
  endTime: timeStr,
  slotMinutes: z.number().int().positive().optional(),
});

/** Doctors manage their own availability; admins/reception may target any doctor. */
const resolveDoctorId = (req, provided) =>
  req.user.role === ROLES.DOCTOR ? req.user.id : provided;

// GET /api/availability?doctorId=&branchId= — list weekly rules
export const listAvailability = asyncHandler(async (req, res) => {
  const params = [req.clinicId];
  let sql = 'SELECT * FROM doctor_availability WHERE clinic_id = $1';
  // Doctors only ever see their own rules.
  const doctorId = req.user.role === ROLES.DOCTOR ? req.user.id : req.query.doctorId;
  if (doctorId) {
    params.push(doctorId);
    sql += ` AND doctor_id = $${params.length}`;
  }
  if (req.query.branchId) {
    params.push(req.query.branchId);
    sql += ` AND branch_id = $${params.length}`;
  }
  sql += ' ORDER BY day_of_week, start_time';
  const { rows } = await query(sql, params);
  return ok(res, { availability: rows });
});

// POST /api/availability — create a weekly rule
export const createAvailability = asyncHandler(async (req, res) => {
  const b = ruleSchema.parse(req.body);
  const doctorId = resolveDoctorId(req, b.doctorId);
  if (!doctorId) throw new HttpError(400, 'doctorId is required.');
  if (b.startTime >= b.endTime) throw new HttpError(400, 'startTime must be before endTime.');

  const { rows } = await query(
    `INSERT INTO doctor_availability (clinic_id, doctor_id, branch_id, day_of_week, start_time, end_time, slot_minutes)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [req.clinicId, doctorId, b.branchId, b.dayOfWeek, b.startTime, b.endTime, b.slotMinutes ?? 30]
  );
  return ok(res, { availability: rows[0] }, 201);
});

// DELETE /api/availability/:id
export const deleteAvailability = asyncHandler(async (req, res) => {
  const params = [req.params.id, req.clinicId];
  let sql = 'DELETE FROM doctor_availability WHERE id = $1 AND clinic_id = $2';
  // A doctor can only delete their own rule.
  if (req.user.role === ROLES.DOCTOR) {
    params.push(req.user.id);
    sql += ` AND doctor_id = $${params.length}`;
  }
  const { rowCount } = await query(sql, params);
  if (!rowCount) throw new HttpError(404, 'Availability rule not found.');
  return ok(res, { deleted: true });
});

const slotsSchema = z.object({
  doctorId: z.string().uuid(),
  branchId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'must be YYYY-MM-DD'),
});

// GET /api/availability/slots?doctorId=&branchId=&date= — open slots for a day
// Patient-facing: expands the doctor's weekly hours for that date and removes
// slots already taken by non-cancelled appointments.
export const listSlots = asyncHandler(async (req, res) => {
  const { doctorId, branchId, date } = slotsSchema.parse(req.query);

  const [y, m, d] = date.split('-').map(Number);
  const dayOfWeek = new Date(y, m - 1, d).getDay();

  const { rows: rules } = await query(
    `SELECT start_time, end_time, slot_minutes FROM doctor_availability
     WHERE clinic_id = $1 AND doctor_id = $2 AND branch_id = $3 AND day_of_week = $4 AND is_active = TRUE`,
    [req.clinicId, doctorId, branchId, dayOfWeek]
  );

  // Appointments that occupy the doctor's time on this date.
  const { rows: taken } = await query(
    `SELECT scheduled_at, duration_min FROM appointments
     WHERE clinic_id = $1 AND doctor_id = $2 AND scheduled_at::date = $3::date
       AND status IN ('pending', 'booked', 'checked_in', 'in_progress')`,
    [req.clinicId, doctorId, date]
  );
  const busy = taken.map((t) => {
    const start = new Date(t.scheduled_at).getTime();
    return [start, start + (t.duration_min || 30) * 60000];
  });

  const now = Date.now();
  const slots = [];
  const toMin = (t) => {
    const [hh, mm] = t.split(':').map(Number);
    return hh * 60 + mm;
  };

  for (const r of rules) {
    const step = r.slot_minutes || 30;
    for (let mins = toMin(r.start_time); mins + step <= toMin(r.end_time); mins += step) {
      const slot = new Date(y, m - 1, d, Math.floor(mins / 60), mins % 60);
      const s = slot.getTime();
      if (s < now) continue; // don't offer past slots
      const overlaps = busy.some(([bs, be]) => s < be && s + step * 60000 > bs);
      if (!overlaps) slots.push(slot.toISOString());
    }
  }

  slots.sort();
  return ok(res, { slots });
});
