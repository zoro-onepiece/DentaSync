/**
 * RBAC roles — the single source of truth for the server.
 *
 * These strings must match the `user_role` ENUM in src/db/schema.sql and the
 * ROLES map in client/src/lib/roles.js. They travel in the JWT `role` claim.
 */
export const ROLES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  CLINIC_ADMIN: 'CLINIC_ADMIN',
  DOCTOR: 'DOCTOR',
  RECEPTIONIST: 'RECEPTIONIST',
  PATIENT: 'PATIENT',
};

export const ALL_ROLES = Object.values(ROLES);

/** Roles that belong to clinic staff (everyone except patients). */
export const STAFF_ROLES = [
  ROLES.SUPER_ADMIN,
  ROLES.CLINIC_ADMIN,
  ROLES.DOCTOR,
  ROLES.RECEPTIONIST,
];

/** Roles a CLINIC_ADMIN is allowed to create via the staff management UI. */
export const ASSIGNABLE_STAFF_ROLES = [ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST];
