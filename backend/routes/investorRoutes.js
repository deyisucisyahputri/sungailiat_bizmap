import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createInvestor,
  deleteInvestor,
  getAllInvestors,
  getMyOwnedSpots,
  getMyInvestorProfile,
  updateInvestor,
} from '../controllers/investorController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', authenticate, authorizeRoles('ADMIN', 'ANALYST'), getAllInvestors);
router.get('/me', authenticate, authorizeRoles('PELAKU_USAHA'), getMyInvestorProfile);
router.get('/me/spots', authenticate, authorizeRoles('INVESTOR'), getMyOwnedSpots);

router.post(
  '/',
  authenticate,
  authorizeRoles('PELAKU_USAHA', 'ADMIN'),
  [
    body('budget').isFloat({ min: 0 }).withMessage('Anggaran harus berupa angka >= 0'),
    body('preferred_sector')
      .trim()
      .notEmpty()
      .withMessage('Sektor bisnis pilihan wajib diisi')
      .isLength({ max: 50 }),
    handleValidationErrors,
  ],
  createInvestor
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('PELAKU_USAHA', 'ADMIN'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID investor tidak valid'),
    body('budget').isFloat({ min: 0 }).withMessage('Anggaran harus berupa angka >= 0'),
    body('preferred_sector')
      .trim()
      .notEmpty()
      .withMessage('Sektor bisnis pilihan wajib diisi')
      .isLength({ max: 50 }),
    handleValidationErrors,
  ],
  updateInvestor
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID investor tidak valid'), handleValidationErrors],
  deleteInvestor
);

export default router;
