import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';

const branchSchema = z.object({
  name: z.string().min(1),
  address: z.string().optional(),
  city: z.string().optional(),
  phone: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
  openingHours: z.record(z.any()).optional(),
});

// GET /api/branches — all branches for the tenant
export const listBranches = asyncHandler(async (req, res) => {
  const { rows } = await query(
    'SELECT * FROM branches WHERE clinic_id = $1 ORDER BY created_at',
    [req.clinicId]
  );
  return ok(res, { branches: rows });
});

// POST /api/branches — admin adds a branch (dynamic branch management)
export const createBranch = asyncHandler(async (req, res) => {
  const b = branchSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO branches (clinic_id, name, address, city, phone, latitude, longitude, opening_hours)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [req.clinicId, b.name, b.address ?? null, b.city ?? null, b.phone ?? null, b.latitude ?? null, b.longitude ?? null, b.openingHours ?? {}]
  );
  return ok(res, { branch: rows[0] }, 201);
});

// PATCH /api/branches/:id — admin edits a branch
export const updateBranch = asyncHandler(async (req, res) => {
  const b = branchSchema.partial().parse(req.body);
  const { rows } = await query(
    `UPDATE branches SET
       name = COALESCE($3, name),
       address = COALESCE($4, address),
       city = COALESCE($5, city),
       phone = COALESCE($6, phone),
       latitude = COALESCE($7, latitude),
       longitude = COALESCE($8, longitude),
       opening_hours = COALESCE($9, opening_hours),
       updated_at = now()
     WHERE id = $1 AND clinic_id = $2
     RETURNING *`,
    [req.params.id, req.clinicId, b.name ?? null, b.address ?? null, b.city ?? null, b.phone ?? null, b.latitude ?? null, b.longitude ?? null, b.openingHours ?? null]
  );
  if (!rows[0]) throw new HttpError(404, 'Branch not found.');
  return ok(res, { branch: rows[0] });
});

// DELETE /api/branches/:id — admin removes a branch
export const deleteBranch = asyncHandler(async (req, res) => {
  const { rowCount } = await query('DELETE FROM branches WHERE id = $1 AND clinic_id = $2', [
    req.params.id,
    req.clinicId,
  ]);
  if (!rowCount) throw new HttpError(404, 'Branch not found.');
  return ok(res, { deleted: true });
});
