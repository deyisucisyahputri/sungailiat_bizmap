import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createSession,
  deleteSession,
  getFeasibilityPreview,
  getRecommendations,
  getSessions,
  updateSession,
} from '../controllers/sessionController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.get('/recommendations', authenticate, authorizeRoles('PELAKU_USAHA'), getRecommendations);
router.get(
  '/preview/:spot_id',
  authenticate,
  authorizeRoles('PELAKU_USAHA', 'ANALYST', 'ADMIN'),
  [param('spot_id').isInt({ min: 1 }).withMessage('ID titik tidak valid'), handleValidationErrors],
  getFeasibilityPreview
);

router.get('/', authenticate, authorizeRoles('PELAKU_USAHA', 'ANALYST', 'ADMIN'), getSessions);

router.post(
  '/',
  authenticate,
  authorizeRoles('PELAKU_USAHA'),
  [
    body('spot_id').isInt({ min: 1 }).withMessage('Titik lokasi wajib dipilih'),
    handleValidationErrors,
  ],
  createSession
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('ANALYST', 'ADMIN'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID sesi tidak valid'),
    body('score').isFloat({ min: 0, max: 100 }).withMessage('Skor harus antara 0 hingga 100'),
    body('status').isIn(['PENDING', 'APPROVED', 'REJECTED']).withMessage('Status evaluasi tidak valid'),
    body('review_note').optional({ nullable: true }).isLength({ max: 2000 }),
    handleValidationErrors,
  ],
  updateSession
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID sesi tidak valid'), handleValidationErrors],
  deleteSession
);

export default router;
