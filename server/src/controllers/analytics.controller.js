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
