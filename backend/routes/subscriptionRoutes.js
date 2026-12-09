import { Router } from 'express';
import { body } from 'express-validator';
import {
  createSubscriptionCheckout,
  getApplicationFees,
  getMySubscription,
  handleMidtransNotification,
  updateApplicationFees,
} from '../controllers/subscriptionController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.post('/notifications/midtrans', handleMidtransNotification);
router.get('/fees', authenticate, authorizeRoles('ADMIN', 'INVESTOR'), getApplicationFees);
router.put(
  '/fees',
  authenticate,
  authorizeRoles('ADMIN'),
  [
    body('monthly_amount').isFloat({ min: 0 }),
    body('yearly_amount').isFloat({ min: 0 }),
    handleValidationErrors,
  ],
  updateApplicationFees
);
router.get('/me', authenticate, authorizeRoles('INVESTOR'), getMySubscription);
router.post(
  '/checkout',
  authenticate,
  authorizeRoles('INVESTOR'),
  [
    body('spot_id').isInt({ min: 1 }),
    body('billing_period').isIn(['MONTHLY', 'YEARLY']),
    body('payment_method').isIn(['DEBIT', 'CREDIT', 'QRIS']),
    handleValidationErrors,
  ],
  createSubscriptionCheckout
);

export default router;
