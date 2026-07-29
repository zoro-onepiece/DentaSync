import { Router } from 'express';
import { login, registerPatient, me } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

router.post('/login', login);
router.post('/register', registerPatient);
router.get('/me', authenticate, me);

export default router;
