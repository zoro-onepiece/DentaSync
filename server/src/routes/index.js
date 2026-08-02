import { Router } from 'express';
import authRoutes from './auth.routes.js';
import clinicRoutes from './clinic.routes.js';
import branchRoutes from './branch.routes.js';
import patientRoutes from './patient.routes.js';
import appointmentRoutes from './appointment.routes.js';
import invoiceRoutes from './invoice.routes.js';
import analyticsRoutes from './analytics.routes.js';
import userRoutes from './user.routes.js';
import portalRoutes from './portal.routes.js';
import aiRoutes from './ai.routes.js';
import availabilityRoutes from './availability.routes.js';

const router = Router();

router.get('/health', (req, res) => res.json({ status: 'ok', service: 'dentasync-api' }));

router.use('/auth', authRoutes);
router.use('/clinics', clinicRoutes);
router.use('/branches', branchRoutes);
router.use('/patients', patientRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/invoices', invoiceRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/users', userRoutes);
router.use('/portal', portalRoutes);
router.use('/ai', aiRoutes);
router.use('/availability', availabilityRoutes);

export default router;
