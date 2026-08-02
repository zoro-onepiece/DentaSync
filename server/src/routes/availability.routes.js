import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  listAvailability,
  createAvailability,
  deleteAvailability,
  listSlots,
} from '../controllers/availability.controller.js';

const router = Router();

router.use(authenticate);

// Open slots feed the patient portal's booking picker, so patients may read it.
router.get('/slots', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST, ROLES.PATIENT), listSlots);

// Managing weekly rules is staff-only (a doctor is scoped to their own).
router.get('/', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), listAvailability);
router.post('/', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), createAvailability);
router.delete('/:id', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), deleteAvailability);

export default router;
