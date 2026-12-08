import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  createSpot,
  deleteSpot,
  getAllSpots,
  getNearestSpots,
  getSpotById,
  updateSpot,
} from '../controllers/spotController.js';
import { authenticate, authorizeRoles, optionalAuth } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', optionalAuth, getAllSpots);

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
  authorizeRoles('ADMIN'),
  [
    body('zone_id').isInt({ min: 1 }).withMessage('ID zona wajib dipilih'),
    body('spot_code').trim().notEmpty().withMessage('Kode titik wajib diisi').isLength({ max: 20 }),
    body('status').optional().isIn(['AVAILABLE', 'OCCUPIED', 'RESERVED']).withMessage('Status tidak valid'),
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude harus angka valid'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude harus angka valid'),
    handleValidationErrors,
  ],
  createSpot
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'),
    body('zone_id').isInt({ min: 1 }).withMessage('ID zona wajib dipilih'),
    body('spot_code').trim().notEmpty().withMessage('Kode titik wajib diisi').isLength({ max: 20 }),
    body('status').isIn(['AVAILABLE', 'OCCUPIED', 'RESERVED']).withMessage('Status tidak valid'),
    body('lat').isFloat({ min: -90, max: 90 }).withMessage('Latitude harus angka valid'),
    body('lng').isFloat({ min: -180, max: 180 }).withMessage('Longitude harus angka valid'),
    handleValidationErrors,
  ],
  updateSpot
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID titik tidak valid'), handleValidationErrors],
  deleteSpot
);

export default router;
