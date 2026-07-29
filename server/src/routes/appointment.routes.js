import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  listAppointments,
  createAppointment,
  updateStatus,
  guestBooking,
} from '../controllers/appointment.controller.js';

const router = Router();

// PUBLIC guest booking (no auth) — tenant resolved from clinicSlug in body.
router.post('/guest', guestBooking);

router.use(authenticate);

router.get('/', listAppointments);
router.post('/', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), createAppointment);
router.patch('/:id/status', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), updateStatus);

export default router;
