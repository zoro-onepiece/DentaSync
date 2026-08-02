import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { overview, systemOverview } from '../controllers/analytics.controller.js';

const router = Router();

router.use(authenticate);
router.get('/overview', authorize(ROLES.CLINIC_ADMIN), overview);
router.get('/system', authorize(ROLES.SUPER_ADMIN), systemOverview);

export default router;
