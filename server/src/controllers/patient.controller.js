import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';

const patientSchema = z.object({
  fullName: z.string().min(1),
  branchId: z.string().uuid().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  address: z.string().optional(),
  allergies: z.string().optional(),
  medicalHistory: z.record(z.any()).optional(),
});

// GET /api/patients — staff list patients (tenant-scoped, optional search)
export const listPatients = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').toString().trim();
  const params = [req.clinicId];
  let sql = 'SELECT * FROM patients WHERE clinic_id = $1';
  if (search) {
    params.push(`%${search}%`);
    sql += ` AND (full_name ILIKE $2 OR phone ILIKE $2 OR email ILIKE $2)`;
  }
  sql += ' ORDER BY created_at DESC LIMIT 200';
  const { rows } = await query(sql, params);
  return ok(res, { patients: rows });
});

// GET /api/patients/:id
export const getPatient = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT * FROM patients WHERE id = $1 AND clinic_id = $2', [
    req.params.id,
    req.clinicId,
  ]);
  if (!rows[0]) throw new HttpError(404, 'Patient not found.');
  return ok(res, { patient: rows[0] });
});

// POST /api/patients — receptionist walk-in registration
export const createPatient = asyncHandler(async (req, res) => {
  const p = patientSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO patients (clinic_id, branch_id, full_name, date_of_birth, gender, phone, email, address, allergies, medical_history)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING *`,
    [
      req.clinicId,
      p.branchId ?? null,
      p.fullName,
      p.dateOfBirth ?? null,
      p.gender ?? null,
      p.phone ?? null,
      p.email ?? null,
      p.address ?? null,
      p.allergies ?? null,
      p.medicalHistory ?? {},
    ]
  );
  return ok(res, { patient: rows[0] }, 201);
});

// PATCH /api/patients/:id
export const updatePatient = asyncHandler(async (req, res) => {
  const p = patientSchema.partial().parse(req.body);
  const { rows } = await query(
    `UPDATE patients SET
       full_name = COALESCE($3, full_name),
       branch_id = COALESCE($4, branch_id),
       date_of_birth = COALESCE($5, date_of_birth),
       gender = COALESCE($6, gender),
       phone = COALESCE($7, phone),
       email = COALESCE($8, email),
       address = COALESCE($9, address),
       allergies = COALESCE($10, allergies),
       medical_history = COALESCE($11, medical_history),
       updated_at = now()
     WHERE id = $1 AND clinic_id = $2 RETURNING *`,
    [
      req.params.id,
      req.clinicId,
      p.fullName ?? null,
      p.branchId ?? null,
      p.dateOfBirth ?? null,
      p.gender ?? null,
      p.phone ?? null,
      p.email ?? null,
      p.address ?? null,
      p.allergies ?? null,
      p.medicalHistory ?? null,
    ]
  );
  if (!rows[0]) throw new HttpError(404, 'Patient not found.');
  return ok(res, { patient: rows[0] });
});
