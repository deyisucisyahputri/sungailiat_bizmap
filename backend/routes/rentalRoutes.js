import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  addFavorite,
  createRentalApplication,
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

router.get('/favorites', authorizeRoles('PELANGGAN'), listFavorites);
router.post(
  '/favorites/:spot_id',
  authorizeRoles('PELANGGAN'),
  [param('spot_id').isInt({ min: 1 }), handleValidationErrors],
  addFavorite
);
router.delete(
  '/favorites/:spot_id',
  authorizeRoles('PELANGGAN'),
  [param('spot_id').isInt({ min: 1 }), handleValidationErrors],
  removeFavorite
);

router.get('/applications', authorizeRoles('PELANGGAN', 'ADMIN'), listRentalApplications);
router.post(
  '/applications',
  authorizeRoles('PELANGGAN'),
  [body('spot_id').isInt({ min: 1 }).withMessage('Kios yang diajukan tidak valid'), handleValidationErrors],
  createRentalApplication
);
router.put(
  '/applications/:application_id',
  authorizeRoles('ADMIN'),
  [
    param('application_id').isInt({ min: 1 }),
    body('status').isIn(['APPROVED', 'REJECTED']),
    handleValidationErrors,
  ],
  reviewRentalApplication
);

router.get('/bills', authorizeRoles('PELANGGAN', 'ADMIN'), listRentalBills);
router.post(
  '/bills/:bill_id/payment',
  authorizeRoles('PELANGGAN'),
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

export default router;
