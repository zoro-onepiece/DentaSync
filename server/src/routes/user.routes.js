import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { listUsers, createUser, updateUser } from '../controllers/user.controller.js';

const router = Router();

router.use(authenticate);

// Staff directory: clinic admins manage; doctors/receptionists may read (e.g. doctor pickers).
router.get('/', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.RECEPTIONIST), listUsers);
router.post('/', authorize(ROLES.CLINIC_ADMIN), createUser);
router.patch('/:id', authorize(ROLES.CLINIC_ADMIN), updateUser);

export default router;
