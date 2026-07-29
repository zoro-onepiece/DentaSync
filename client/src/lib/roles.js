/**
 * RBAC roles — mirrors server/src/constants/roles.js and the `user_role` ENUM
 * in server/src/db/schema.sql. These arrive in the JWT `role` claim.
 */
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  CLINIC_ADMIN: 'CLINIC_ADMIN',
  DOCTOR: 'DOCTOR',
  RECEPTIONIST: 'RECEPTIONIST',
  PATIENT: 'PATIENT',
};

/** Roles a clinic admin can assign when creating staff. */
export const ASSIGNABLE_STAFF_ROLES = [ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST];

/** Human-readable labels for role badges and dropdowns. */
export const ROLE_LABELS = {
  [ROLES.SUPER_ADMIN]: 'Super Admin',
  [ROLES.CLINIC_ADMIN]: 'Clinic Admin',
  [ROLES.DOCTOR]: 'Doctor',
  [ROLES.RECEPTIONIST]: 'Receptionist',
  [ROLES.PATIENT]: 'Patient',
};

/**
 * Where each role lands after login. Staff share /dashboard (its content is
 * role-aware); patients go to their appointments.
 */
export const HOME_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: '/dashboard',
  [ROLES.CLINIC_ADMIN]: '/dashboard',
  [ROLES.DOCTOR]: '/dashboard',
  [ROLES.RECEPTIONIST]: '/dashboard',
  [ROLES.PATIENT]: '/my-appointments',
};

export const homeFor = (role) => HOME_BY_ROLE[role] || '/login';
