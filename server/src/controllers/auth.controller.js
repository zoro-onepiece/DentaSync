import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { query } from '../config/db.js';
import { signToken } from '../utils/token.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';

// Login is email + password only — the clinic is derived from the user row,
// which is why users.email carries a global UNIQUE constraint (see schema.sql).
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const registerSchema = z.object({
  clinicSlug: z.string().min(1),
  fullName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
  phone: z.string().optional(),
});

const resolveClinic = async (slug) => {
  const { rows } = await query('SELECT id, name, slug, theme FROM clinics WHERE slug = $1 AND is_active = TRUE', [slug]);
  if (!rows[0]) throw new HttpError(404, 'Clinic not found.');
  return rows[0];
};

// POST /api/auth/login — email + password; clinic comes from the user row.
export const login = asyncHandler(async (req, res) => {
  const body = loginSchema.parse(req.body);

  const { rows } = await query(
    `SELECT u.*, c.name AS clinic_name, c.slug AS clinic_slug, c.theme AS clinic_theme
     FROM users u
     JOIN clinics c ON c.id = u.clinic_id
     WHERE u.email = $1 AND u.is_active = TRUE AND c.is_active = TRUE`,
    [body.email.toLowerCase()]
  );
  const user = rows[0];
  // Same generic message whether the email is unknown or the password is wrong,
  // so the endpoint can't be used to enumerate accounts.
  if (!user || !(await bcrypt.compare(body.password, user.password_hash))) {
    throw new HttpError(401, 'Invalid credentials.');
  }

  const token = signToken(user);
  return ok(res, {
    token,
    user: { id: user.id, role: user.role, fullName: user.full_name, email: user.email, clinicId: user.clinic_id },
    clinic: {
      id: user.clinic_id,
      name: user.clinic_name,
      slug: user.clinic_slug,
      theme: user.clinic_theme,
    },
  });
});

// POST /api/auth/register  (public patient self-registration)
export const registerPatient = asyncHandler(async (req, res) => {
  const body = registerSchema.parse(req.body);
  const clinic = await resolveClinic(body.clinicSlug);

  // Email is globally unique, so check across all clinics.
  const existing = await query('SELECT 1 FROM users WHERE email = $1', [body.email.toLowerCase()]);
  if (existing.rowCount) throw new HttpError(409, 'An account with this email already exists.');

  const passwordHash = await bcrypt.hash(body.password, 10);
  const { rows } = await query(
    `INSERT INTO users (clinic_id, role, full_name, email, password_hash, phone)
     VALUES ($1, 'PATIENT', $2, $3, $4, $5)
     RETURNING id, clinic_id, role, full_name, email`,
    [clinic.id, body.fullName, body.email.toLowerCase(), passwordHash, body.phone || null]
  );
  const user = rows[0];

  // Create a linked patient profile.
  await query(
    'INSERT INTO patients (clinic_id, user_id, full_name, email, phone) VALUES ($1, $2, $3, $4, $5)',
    [clinic.id, user.id, body.fullName, body.email.toLowerCase(), body.phone || null]
  );

  const token = signToken(user);
  return ok(
    res,
    {
      token,
      user: { id: user.id, role: user.role, fullName: user.full_name, email: user.email, clinicId: user.clinic_id },
    },
    201
  );
});

// GET /api/auth/me
export const me = asyncHandler(async (req, res) => {
  const { rows } = await query(
    'SELECT id, clinic_id, role, full_name, email, phone, branch_id FROM users WHERE id = $1',
    [req.user.id]
  );
  if (!rows[0]) throw new HttpError(404, 'User not found.');
  return ok(res, { user: rows[0] });
});
