import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { requireFeature } from '../middleware/featureFlag.js';
import { listInvoices, getInvoice, createInvoice, recordPayment } from '../controllers/invoice.controller.js';

const router = Router();

router.use(authenticate);
// Billing is a modular feature — gated by the per-clinic feature flag.
router.use(requireFeature('billing'));

router.get('/', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), listInvoices);
router.get('/:id', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), getInvoice);
router.post('/', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), createInvoice);
router.post('/:id/payments', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), recordPayment);

export default router;
