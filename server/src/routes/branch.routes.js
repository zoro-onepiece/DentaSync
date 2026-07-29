import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { listBranches, createBranch, updateBranch, deleteBranch } from '../controllers/branch.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', listBranches);
// Dynamic branch management is clinic-admin only.
router.post('/', authorize(ROLES.CLINIC_ADMIN), createBranch);
router.patch('/:id', authorize(ROLES.CLINIC_ADMIN), updateBranch);
router.delete('/:id', authorize(ROLES.CLINIC_ADMIN), deleteBranch);

export default router;
