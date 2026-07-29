import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { overview } from '../controllers/analytics.controller.js';

const router = Router();

router.use(authenticate);
router.get('/overview', authorize(ROLES.CLINIC_ADMIN), overview);

export default router;
