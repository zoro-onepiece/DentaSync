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
 * Where each role lands after login. Super Admin gets the SaaS-wide dashboard;
 * Clinic Admin gets the tenant overview; Doctor/Receptionist share the
 * role-aware /dashboard; patients go to their appointments.
 */
export const HOME_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: '/superadmin-dashboard',
  [ROLES.CLINIC_ADMIN]: '/dashboard/overview',
  [ROLES.DOCTOR]: '/dashboard',
  [ROLES.RECEPTIONIST]: '/dashboard',
  [ROLES.PATIENT]: '/my-appointments',
};

export const homeFor = (role) => HOME_BY_ROLE[role] || '/login';
