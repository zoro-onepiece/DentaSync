import { query } from '../config/db.js';
import { fail } from '../utils/http.js';

/**
 * requireFeature(featureKey) — blocks a route unless the authenticated user's
 * clinic has the module enabled in the feature_flags table.
 *
 * Enables modular SaaS packaging: Billing, AI Assistant, Notifications, etc.
 * can be toggled per clinic without code changes.
 *
 *   router.use('/invoices', authenticate, requireFeature('billing'), invoiceRoutes)
 */
export const requireFeature = (featureKey) => async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT enabled FROM feature_flags WHERE clinic_id = $1 AND feature = $2',
      [req.clinicId, featureKey]
    );
    const enabled = rows[0]?.enabled === true;
    if (!enabled) {
      return fail(res, 403, `The "${featureKey}" module is not enabled for this clinic.`);
    }
    return next();
  } catch (err) {
    return next(err);
  }
};
