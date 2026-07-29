import { verifyToken } from '../utils/token.js';
import { fail } from '../utils/http.js';
import { ROLES } from '../constants/roles.js';

/**
 * authenticate — verifies the JWT and attaches req.user.
 * Anchors clinic_id from the signed token so downstream queries are tenant-safe.
 */
export const authenticate = (req, res, next) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return fail(res, 401, 'Authentication required.');
  }

  try {
    const payload = verifyToken(token);
    req.user = {
      id: payload.sub,
      clinicId: payload.clinic_id,
      role: payload.role,
      name: payload.name,
    };
    // clinicId is used by every tenant-scoped query.
    req.clinicId = payload.clinic_id;
    return next();
  } catch {
    return fail(res, 401, 'Invalid or expired token.');
  }
};

/**
 * authorize(...roles) — RBAC guard. Use after authenticate.
 *   router.post('/', authenticate, authorize(ROLES.CLINIC_ADMIN), handler)
 *
 * SUPER_ADMIN is implicitly allowed everywhere: it is the platform-owner role
 * and sits above per-clinic permissions. Pass no roles to mean
 * "any authenticated user".
 */
export const authorize =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!req.user) {
      return fail(res, 401, 'Authentication required.');
    }
    if (req.user.role === ROLES.SUPER_ADMIN) {
      return next();
    }
    if (allowedRoles.length && !allowedRoles.includes(req.user.role)) {
      return fail(
        res,
        403,
        `Your role (${req.user.role}) does not have permission to perform this action.`
      );
    }
    return next();
  };
