import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { listPatients, getPatient, createPatient, updatePatient } from '../controllers/patient.controller.js';

const router = Router();

router.use(authenticate);

// Staff roles manage patient records.
router.get('/', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), listPatients);
router.get('/:id', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), getPatient);
router.post('/', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), createPatient);
router.patch('/:id', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), updatePatient);

export default router;
