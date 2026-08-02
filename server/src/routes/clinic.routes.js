import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import {
  getCurrentClinic,
  getPublicClinic,
  listPublicClinics,
  updateCurrentClinic,
  listFeatures,
  toggleFeature,
} from '../controllers/clinic.controller.js';

const router = Router();

// Public — signup clinic picker + landing page bootstrap
router.get('/public', listPublicClinics);
router.get('/public/:slug', getPublicClinic);

// Authenticated (tenant-scoped)
router.get('/current', authenticate, getCurrentClinic);
router.patch('/current', authenticate, authorize(ROLES.CLINIC_ADMIN), updateCurrentClinic);
router.get('/current/features', authenticate, listFeatures);
router.patch('/current/features/:feature', authenticate, authorize(ROLES.CLINIC_ADMIN), toggleFeature);

export default router;
