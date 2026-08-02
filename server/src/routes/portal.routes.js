import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { myProfile, myAppointments, myInvoices, bookingOptions, bookAppointment } from '../controllers/portal.controller.js';

const router = Router();

router.use(authenticate);
// Patient-facing self-service endpoints — always scoped to the caller's own records.
router.use(authorize(ROLES.PATIENT));

router.get('/me', myProfile);
router.get('/appointments', myAppointments);
router.post('/appointments', bookAppointment);
router.get('/booking-options', bookingOptions);
router.get('/invoices', myInvoices);

export default router;
