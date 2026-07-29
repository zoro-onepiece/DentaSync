import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { ASSIGNABLE_STAFF_ROLES } from '../constants/roles.js';

// GET /api/users — staff directory (tenant-scoped). Optional ?role= filter.
export const listUsers = asyncHandler(async (req, res) => {
  const params = [req.clinicId];
  let sql = `SELECT u.id, u.role, u.full_name, u.email, u.phone, u.specialty, u.branch_id,
                    b.name AS branch_name, u.is_active
             FROM users u LEFT JOIN branches b ON b.id = u.branch_id
             WHERE u.clinic_id = $1`;
  if (req.query.role) {
    params.push(req.query.role);
    sql += ` AND u.role = $${params.length}`;
  }
  sql += ' ORDER BY u.role, u.full_name';
  const { rows } = await query(sql, params);
  return ok(res, { users: rows });
});

const staffSchema = z.object({
  role: z.enum(ASSIGNABLE_STAFF_ROLES),
  fullName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
  specialty: z.string().optional(),
  branchId: z.string().uuid().optional(),
});

// POST /api/users — clinic admin creates a staff member for the clinic
export const createUser = asyncHandler(async (req, res) => {
  const b = staffSchema.parse(req.body);
  // Email is globally unique (login is email + password only), so check across
  // all clinics rather than just this tenant.
  const existing = await query('SELECT 1 FROM users WHERE email = $1', [b.email.toLowerCase()]);
  if (existing.rowCount) throw new HttpError(409, 'A user with this email already exists.');

  const passwordHash = await bcrypt.hash(b.password, 10);
  const { rows } = await query(
    `INSERT INTO users (clinic_id, branch_id, role, full_name, email, password_hash, phone, specialty)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, role, full_name, email, phone, specialty, branch_id`,
    [req.clinicId, b.branchId ?? null, b.role, b.fullName, b.email.toLowerCase(), passwordHash, b.phone ?? null, b.specialty ?? null]
  );
  return ok(res, { user: rows[0] }, 201);
});

const updateSchema = z.object({
  fullName: z.string().min(1).optional(),
  phone: z.string().optional(),
  specialty: z.string().optional(),
  branchId: z.string().uuid().nullable().optional(),
  isActive: z.boolean().optional(),
});

// PATCH /api/users/:id — admin updates staff (branch assignment, activation)
export const updateUser = asyncHandler(async (req, res) => {
  const b = updateSchema.parse(req.body);
  const { rows } = await query(
    `UPDATE users SET
       full_name = COALESCE($3, full_name),
       phone = COALESCE($4, phone),
       specialty = COALESCE($5, specialty),
       branch_id = COALESCE($6, branch_id),
       is_active = COALESCE($7, is_active),
       updated_at = now()
     WHERE id = $1 AND clinic_id = $2
     RETURNING id, role, full_name, email, phone, specialty, branch_id, is_active`,
    [req.params.id, req.clinicId, b.fullName ?? null, b.phone ?? null, b.specialty ?? null, b.branchId ?? null, b.isActive ?? null]
  );
  if (!rows[0]) throw new HttpError(404, 'User not found.');
  return ok(res, { user: rows[0] });
});
