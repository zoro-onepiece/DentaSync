import { z } from 'zod';
import { query } from '../config/db.js';
import { asyncHandler, ok, HttpError } from '../utils/http.js';

// GET /api/clinics/current  — clinic settings + theme + feature flags (tenant-scoped)
export const getCurrentClinic = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT id, name, slug, theme, logo_url, contact_email, contact_phone FROM clinics WHERE id = $1', [
    req.clinicId,
  ]);
  if (!rows[0]) throw new HttpError(404, 'Clinic not found.');

  const flags = await query('SELECT feature, enabled, config FROM feature_flags WHERE clinic_id = $1', [req.clinicId]);
  return ok(res, { clinic: rows[0], features: flags.rows });
});

// GET /api/clinics/public — active clinics for the signup picker (no auth)
export const listPublicClinics = asyncHandler(async (req, res) => {
  const { rows } = await query(
    'SELECT name, slug FROM clinics WHERE is_active = TRUE ORDER BY name'
  );
  return ok(res, { clinics: rows });
});

// GET /api/clinics/public/:slug — public info for the landing page (no auth)
export const getPublicClinic = asyncHandler(async (req, res) => {  const { rows } = await query(
    'SELECT id, name, slug, theme, logo_url, contact_email, contact_phone FROM clinics WHERE slug = $1 AND is_active = TRUE',
    [req.params.slug]
  );
  if (!rows[0]) throw new HttpError(404, 'Clinic not found.');
  const clinic = rows[0];

  const branches = await query(
    'SELECT id, name, address, city, phone, latitude, longitude, opening_hours FROM branches WHERE clinic_id = $1 AND is_active = TRUE',
    [clinic.id]
  );
  const services = await query(
    'SELECT id, name, description, duration_min, price FROM services WHERE clinic_id = $1 AND is_active = TRUE',
    [clinic.id]
  );
  return ok(res, { clinic, branches: branches.rows, services: services.rows });
});

const themeSchema = z.object({
  name: z.string().min(1).optional(),
  theme: z.record(z.string()).optional(),
  logoUrl: z.string().url().optional(),
  contactEmail: z.string().email().optional(),
  contactPhone: z.string().optional(),
});

// PATCH /api/clinics/current — admin updates branding/settings
export const updateCurrentClinic = asyncHandler(async (req, res) => {
  const body = themeSchema.parse(req.body);
  const { rows } = await query(
    `UPDATE clinics SET
       name = COALESCE($2, name),
       theme = COALESCE($3, theme),
       logo_url = COALESCE($4, logo_url),
       contact_email = COALESCE($5, contact_email),
       contact_phone = COALESCE($6, contact_phone),
       updated_at = now()
     WHERE id = $1
     RETURNING id, name, slug, theme, logo_url, contact_email, contact_phone`,
    [req.clinicId, body.name ?? null, body.theme ?? null, body.logoUrl ?? null, body.contactEmail ?? null, body.contactPhone ?? null]
  );
  return ok(res, { clinic: rows[0] });
});

// GET /api/clinics/current/features
export const listFeatures = asyncHandler(async (req, res) => {
  const { rows } = await query('SELECT feature, enabled, config FROM feature_flags WHERE clinic_id = $1 ORDER BY feature', [
    req.clinicId,
  ]);
  return ok(res, { features: rows });
});

const featureSchema = z.object({ enabled: z.boolean() });

// PATCH /api/clinics/current/features/:feature — admin toggles a module
export const toggleFeature = asyncHandler(async (req, res) => {
  const { enabled } = featureSchema.parse(req.body);
  const { rows } = await query(
    `INSERT INTO feature_flags (clinic_id, feature, enabled)
     VALUES ($1, $2, $3)
     ON CONFLICT (clinic_id, feature) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now()
     RETURNING feature, enabled, config`,
    [req.clinicId, req.params.feature, enabled]
  );
  return ok(res, { feature: rows[0] });
});
