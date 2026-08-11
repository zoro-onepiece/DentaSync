import { Router } from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';
import { requireFeature } from '../middleware/featureFlag.js';
import { summarizeNotes, suggestSlots, patientChat } from '../controllers/ai.controller.js';

const router = Router();

router.use(authenticate);
router.use(requireFeature('ai_assistant'));

router.post('/summarize-notes', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR), summarizeNotes);
router.post('/suggest-slots', authorize(ROLES.CLINIC_ADMIN, ROLES.RECEPTIONIST), suggestSlots);
router.post('/patient-chat', authorize(ROLES.CLINIC_ADMIN, ROLES.DOCTOR, ROLES.PATIENT), patientChat);

export default router;
