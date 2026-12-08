import { Router } from 'express';
import { getDashboardStats } from '../controllers/statsController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';

const router = Router();

router.get('/', authenticate, authorizeRoles('ADMIN', 'TATA_KOTA'), getDashboardStats);

export default router;
