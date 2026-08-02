import { z } from 'zod';
import bcrypt from 'bcryptjs';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';
import { ROLES, ASSIGNABLE_STAFF_ROLES } from '../constants/roles.js';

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

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Treat '', '   ' and null as "not provided" rather than as invalid input. */
const optionalText = z.preprocess(
  (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v ?? undefined),
  z.string().optional()
);

/**
 * Accept a role in any casing, plus the pre-refactor aliases, so an older
 * client or a hand-rolled request doesn't fail with an opaque enum error.
 */
const ROLE_ALIASES = {
  ADMIN: ROLES.CLINIC_ADMIN,
  CLINIC_ADMIN: ROLES.CLINIC_ADMIN,
  DOCTOR: ROLES.DOCTOR,
  RECEPTIONIST: ROLES.RECEPTIONIST,
};

const roleField = z.preprocess(
  (v) => (typeof v === 'string' ? ROLE_ALIASES[v.trim().toUpperCase()] ?? v.trim().toUpperCase() : v),
  z.enum(ASSIGNABLE_STAFF_ROLES, {
    errorMap: () => ({ message: `must be one of ${ASSIGNABLE_STAFF_ROLES.join(', ')}` }),
  })
);

const staffSchema = z.object({
  role: roleField,
  fullName: z.string().trim().min(1, 'is required'),
  email: z.string().trim().toLowerCase().email('must be a valid email address'),
  password: z.string().min(6, 'must be at least 6 characters'),
  phone: optionalText,
  specialty: optionalText,
  // A branch may arrive as a UUID, as a name, or under the legacy `home_branch`
  // key. Resolution happens in resolveBranchId() once the clinic is known.
  branchId: optionalText,
  home_branch: optionalText,
  branchName: optionalText,
});

/**
 * Resolve whatever the client sent for "branch" into a branch_id that actually
 * belongs to this clinic. Returns null when nothing was provided (unassigned).
 *
 * Accepts a UUID or a branch name (case-insensitive) so a custom/typed branch
 * name still lands on a valid foreign key instead of a 23503 violation.
 */
const resolveBranchId = async (clinicId, ...candidates) => {
  const raw = candidates.find((c) => typeof c === 'string' && c.trim() !== '');
  if (!raw) return null;
  const value = raw.trim();

  const { rows } = UUID_RE.test(value)
    ? await query('SELECT id FROM branches WHERE id = $1 AND clinic_id = $2', [value, clinicId])
    : await query(
        'SELECT id FROM branches WHERE clinic_id = $1 AND lower(name) = lower($2)',
        [clinicId, value]
      );

  if (rows[0]) return rows[0].id;

  // Unknown branch — tell the caller what's actually available.
  const { rows: available } = await query(
    'SELECT name FROM branches WHERE clinic_id = $1 AND is_active = TRUE ORDER BY name',
    [clinicId]
  );
  const list = available.map((b) => b.name).join(', ') || 'none configured yet';
  throw new HttpError(400, `Unknown branch "${value}". Available branches: ${list}.`, {
    field: 'branchId',
  });
};

// POST /api/users — clinic admin creates a staff member for the clinic
export const createUser = asyncHandler(async (req, res) => {
  // ZodError from here is converted to a 400 with per-field detail by
  // middleware/error.js.
  const b = staffSchema.parse(req.body);

  const branchId = await resolveBranchId(req.clinicId, b.branchId, b.home_branch, b.branchName);

  // Email is globally unique (login is email + password only), so check across
  // all clinics rather than just this tenant.
  const existing = await query('SELECT 1 FROM users WHERE email = $1', [b.email]);
  if (existing.rowCount) throw new HttpError(409, 'A user with this email already exists.');

  const passwordHash = await bcrypt.hash(b.password, 10);
  const { rows } = await query(
    `INSERT INTO users (clinic_id, branch_id, role, full_name, email, password_hash, phone, specialty)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING id, role, full_name, email, phone, specialty, branch_id`,
    [req.clinicId, branchId, b.role, b.fullName, b.email, passwordHash, b.phone ?? null, b.specialty ?? null]
  );

  // Return the branch name too, so the UI can render the new row immediately.
  const user = rows[0];
  if (user.branch_id) {
    const { rows: br } = await query('SELECT name FROM branches WHERE id = $1', [user.branch_id]);
    user.branch_name = br[0]?.name ?? null;
  }
  return ok(res, { user }, 201);
});

const updateSchema = z.object({
  fullName: optionalText,
  phone: optionalText,
  specialty: optionalText,
  // Same flexible branch input as create; null explicitly unassigns.
  branchId: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v ?? undefined),
    z.string().nullable().optional()
  ),
  home_branch: optionalText,
  isActive: z.boolean().optional(),
});

// PATCH /api/users/:id — clinic admin updates staff (branch assignment, activation)
export const updateUser = asyncHandler(async (req, res) => {
  const b = updateSchema.parse(req.body);

  // `null` means "unassign"; a string is resolved to a real branch of this
  // clinic; `undefined` leaves the current branch untouched.
  let branchId;
  if (b.branchId === null) branchId = null;
  else if (b.branchId !== undefined || b.home_branch !== undefined) {
    branchId = await resolveBranchId(req.clinicId, b.branchId, b.home_branch);
  }
  const clearBranch = b.branchId === null;

  const { rows } = await query(
    `UPDATE users SET
       full_name = COALESCE($3, full_name),
       phone = COALESCE($4, phone),
       specialty = COALESCE($5, specialty),
       branch_id = CASE WHEN $8::boolean THEN NULL ELSE COALESCE($6, branch_id) END,
       is_active = COALESCE($7, is_active),
       updated_at = now()
     WHERE id = $1 AND clinic_id = $2
     RETURNING id, role, full_name, email, phone, specialty, branch_id, is_active`,
    [
      req.params.id,
      req.clinicId,
      b.fullName ?? null,
      b.phone ?? null,
      b.specialty ?? null,
      branchId ?? null,
      b.isActive ?? null,
      clearBranch,
    ]
  );
  if (!rows[0]) throw new HttpError(404, 'User not found.');
  return ok(res, { user: rows[0] });
});
