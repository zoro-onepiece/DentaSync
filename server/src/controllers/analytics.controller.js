import { query } from '../config/db.js';
import { asyncHandler, ok } from '../utils/http.js';

// GET /api/analytics/overview — admin KPIs across all branches (tenant-scoped)
export const overview = asyncHandler(async (req, res) => {
  const [patients, appts, revenue, perBranch, revByMonth] = await Promise.all([
    query('SELECT COUNT(*)::int AS c FROM patients WHERE clinic_id = $1', [req.clinicId]),
    query(
      `SELECT status, COUNT(*)::int AS c FROM appointments WHERE clinic_id = $1 GROUP BY status`,
      [req.clinicId]
    ),
    query(
      `SELECT COALESCE(SUM(amount), 0)::numeric AS total FROM payments WHERE clinic_id = $1`,
      [req.clinicId]
    ),
    query(
      `SELECT b.name AS branch, COUNT(a.id)::int AS appointments
       FROM branches b LEFT JOIN appointments a ON a.branch_id = b.id
       WHERE b.clinic_id = $1 GROUP BY b.name ORDER BY appointments DESC`,
      [req.clinicId]
    ),
    query(
      `SELECT to_char(date_trunc('month', paid_at), 'YYYY-MM') AS month,
              SUM(amount)::numeric AS revenue
       FROM payments WHERE clinic_id = $1
       GROUP BY 1 ORDER BY 1 DESC LIMIT 12`,
      [req.clinicId]
    ),
  ]);

  return ok(res, {
    totalPatients: patients.rows[0].c,
    appointmentsByStatus: appts.rows,
    totalRevenue: Number(revenue.rows[0].total),
    appointmentsByBranch: perBranch.rows,
    revenueByMonth: revByMonth.rows.reverse(),
  });
});

// GET /api/analytics/system — SUPER_ADMIN only. Cross-tenant platform metrics.
// Deliberately excludes patient, billing, and appointment detail — this is a
// SaaS operations view, not a clinic view.
export const systemOverview = asyncHandler(async (req, res) => {
  const [clinics, branches, byRole, perClinic] = await Promise.all([
    query('SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE is_active)::int AS active FROM clinics'),
    query('SELECT COUNT(*)::int AS c FROM branches'),
    query('SELECT role, COUNT(*)::int AS c FROM users WHERE is_active GROUP BY role ORDER BY role'),
    query(
      `SELECT c.name, c.slug, c.is_active,
              (SELECT COUNT(*)::int FROM users u WHERE u.clinic_id = c.id AND u.is_active) AS users,
              (SELECT COUNT(*)::int FROM branches b WHERE b.clinic_id = c.id) AS branches
       FROM clinics c ORDER BY c.name`
    ),
  ]);

  const active = clinics.rows[0].active;
  const total = clinics.rows[0].total;
  return ok(res, {
    totalClinics: total,
    activeClinics: active,
    totalBranches: branches.rows[0].c,
    usersByRole: byRole.rows,
    totalUsers: byRole.rows.reduce((s, r) => s + r.c, 0),
    systemHealth: {
      db: 'ok',
      uptimeSeconds: Math.round(process.uptime()),
      activeClinics: active,
      inactiveClinics: total - active,
    },
    perClinic: perClinic.rows,
  });
});
