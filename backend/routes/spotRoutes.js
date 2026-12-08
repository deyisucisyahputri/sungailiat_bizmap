import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createSpot,
  deleteSpot,
  assignSpotOwner,
  getAllSpots,
  getNearestSpots,
  getSuggestedSpotPrice,
  getSpotById,
  updateSpot,
  updateSpotProperty,
  removeSpotOwner,
} from '../controllers/spotController.js';
import { authenticate, authorizeRoles, optionalAuth } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', optionalAuth, getAllSpots);

router.get(
  '/suggested-price',
  authenticate,
  authorizeRoles('INVESTOR'),
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude tidak valid'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude tidak valid'),
    query('size').isFloat({ gt: 0 }).withMessage('Ukuran tempat harus lebih besar dari 0 m²'),
    handleValidationErrors,
  ],
  getSuggestedSpotPrice
);

router.get(
  '/nearest',
  [
    query('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude tidak valid'),
    query('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude tidak valid'),
    query('limit').optional().isInt({ min: 1, max: 25 }),
    handleValidationErrors,
    optionalAuth,
  ],
  getNearestSpots
);

router.get(
  '/:id',
  optionalAuth,
  [param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'), handleValidationErrors],
  getSpotById
);

router.post(
  '/',
  authenticate,
  authorizeRoles('ADMIN', 'INVESTOR'),
  [
    body('zone_id').isInt({ min: 1 }).withMessage('ID zona wajib dipilih'),
    body('spot_code').trim().notEmpty().withMessage('Kode titik wajib diisi').isLength({ max: 20 }),
    body('name').optional({ nullable: true }).isLength({ max: 100 }),
    body('address').optional({ nullable: true }).isLength({ max: 255 }),
    body('price').optional({ nullable: true }).isFloat({ min: 0 }),
    body('size').optional({ nullable: true }).isFloat({ min: 0 }),
    body('description').optional({ nullable: true }).isLength({ max: 5000 }),
    body('status').optional().isIn(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'INACTIVE']).withMessage('Status tidak valid'),
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude harus angka valid'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude harus angka valid'),
    handleValidationErrors,
  ],
  createSpot
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN', 'INVESTOR'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'),
    body('zone_id').isInt({ min: 1 }).withMessage('ID zona wajib dipilih'),
    body('spot_code').trim().notEmpty().withMessage('Kode titik wajib diisi').isLength({ max: 20 }),
    body('status').isIn(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'INACTIVE']).withMessage('Status tidak valid'),
    body('name').optional({ nullable: true }).isLength({ max: 100 }),
    body('address').optional({ nullable: true }).isLength({ max: 255 }),
    body('price').optional({ nullable: true }).isFloat({ min: 0 }),
    body('size').optional({ nullable: true }).isFloat({ min: 0 }),
    body('description').optional({ nullable: true }).isLength({ max: 5000 }),
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude harus angka valid'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude harus angka valid'),
    handleValidationErrors,
  ],
  updateSpot
);

router.patch(
  '/:id/property',
  authenticate,
  authorizeRoles('ADMIN', 'INVESTOR'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'),
    body('name').optional({ nullable: true }).isLength({ max: 100 }),
    body('address').optional({ nullable: true }).isLength({ max: 255 }),
    body('price').optional({ nullable: true }).isFloat({ min: 0 }),
    body('size').optional({ nullable: true }).isFloat({ min: 0 }),
    body('description').optional({ nullable: true }).isLength({ max: 5000 }),
    body('status').optional().isIn(['AVAILABLE', 'INACTIVE']).withMessage('Status tidak valid'),
    handleValidationErrors,
  ],
  updateSpotProperty
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'), handleValidationErrors],
  deleteSpot
);

router.put(
  '/:id/owner',
  authenticate,
  authorizeRoles('ADMIN'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'),
    body('user_id').isInt({ min: 1 }).withMessage('ID pemilik tidak valid'),
    handleValidationErrors,
  ],
  assignSpotOwner
);

router.delete(
  '/:id/owner',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'), handleValidationErrors],
  removeSpotOwner
);

export default router;
