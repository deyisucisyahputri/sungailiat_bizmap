import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  addFavorite,
  createRentalApplication,
  getBillPaymentProof,
  getRentalRevenueSummary,
  listFavorites,
  listRentalApplications,
  listRentalBills,
  removeFavorite,
  reviewRentalApplication,
  submitBillPayment,
  verifyBillPayment,
} from '../controllers/rentalController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.use(authenticate);

router.get('/favorites', authorizeRoles('PELAKU_USAHA'), listFavorites);
router.post(
  '/favorites/:spot_id',
  authorizeRoles('PELAKU_USAHA'),
  [param('spot_id').isInt({ min: 1 }), handleValidationErrors],
  addFavorite
);
router.delete(
  '/favorites/:spot_id',
  authorizeRoles('PELAKU_USAHA'),
  [param('spot_id').isInt({ min: 1 }), handleValidationErrors],
  removeFavorite
);

router.get('/applications', authorizeRoles('PELAKU_USAHA', 'INVESTOR', 'ADMIN'), listRentalApplications);
router.post(
  '/applications',
  authorizeRoles('PELAKU_USAHA'),
  [
    body('spot_id').isInt({ min: 1 }).withMessage('Kios yang diajukan tidak valid'),
    body('duration_months').optional().isInt({ min: 1, max: 12 })
      .withMessage('Durasi sewa harus 1–12 bulan'),
    handleValidationErrors,
  ],
  createRentalApplication
);
router.put(
  '/applications/:application_id',
  authorizeRoles('INVESTOR', 'ADMIN'),
  [
    param('application_id').isInt({ min: 1 }),
    body('status').isIn(['APPROVED', 'REJECTED']),
    handleValidationErrors,
  ],
  reviewRentalApplication
);

router.get('/bills', authorizeRoles('PELAKU_USAHA', 'ADMIN'), listRentalBills);
router.get(
  '/bills/:bill_id/proof',
  authorizeRoles('ADMIN'),
  [param('bill_id').isInt({ min: 1 }), handleValidationErrors],
  getBillPaymentProof
);
router.post(
  '/bills/:bill_id/payment',
  authorizeRoles('PELAKU_USAHA'),
  [
    param('bill_id').isInt({ min: 1 }),
    body('payment_reference').trim().notEmpty().isLength({ max: 100 }),
    handleValidationErrors,
  ],
  submitBillPayment
);
router.put(
  '/bills/:bill_id/verify',
  authorizeRoles('ADMIN'),
  [
    param('bill_id').isInt({ min: 1 }),
    body('status').isIn(['PAID', 'REJECTED']),
    handleValidationErrors,
  ],
  verifyBillPayment
);
router.get('/admin/summary', authorizeRoles('ADMIN'), getRentalRevenueSummary);
router.get('/owner/summary', authorizeRoles('INVESTOR'), getRentalRevenueSummary);

export default router;
