import { Router } from 'express';
import { body, param } from 'express-validator';
import {
  createZone,
  deleteZone,
  getAllZones,
  getZoneById,
  updateZone,
} from '../controllers/zoneController.js';
import { authenticate, authorizeRoles, optionalAuth } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', getAllZones);
router.get(
  '/:id',
  optionalAuth,
  [param('id').isInt({ min: 1 }).withMessage('ID zona tidak valid'), handleValidationErrors],
  getZoneById
);

router.post(
  '/',
  authenticate,
  authorizeRoles('ADMIN'),
  [
    body('zone_name').trim().notEmpty().withMessage('Nama zona wajib diisi').isLength({ max: 100 }),
    body('commercial_type')
      .trim()
      .notEmpty()
      .withMessage('Jenis komersial wajib diisi')
      .isLength({ max: 50 }),
    body('target_market')
      .trim()
      .notEmpty()
      .withMessage('Target pasar wajib diisi')
      .isLength({ max: 100 }),
    body('boundary').notEmpty().withMessage('Poligon batas zona (boundary) wajib diisi'),
    handleValidationErrors,
  ],
  createZone
);

router.put(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [
    param('id').isInt({ min: 1 }).withMessage('ID zona tidak valid'),
    body('zone_name').trim().notEmpty().withMessage('Nama zona wajib diisi').isLength({ max: 100 }),
    body('commercial_type').trim().notEmpty().withMessage('Jenis komersial wajib diisi').isLength({ max: 50 }),
    body('target_market').trim().notEmpty().withMessage('Target pasar wajib diisi').isLength({ max: 100 }),
    handleValidationErrors,
  ],
  updateZone
);

router.delete(
  '/:id',
  authenticate,
  authorizeRoles('ADMIN'),
  [param('id').isInt({ min: 1 }).withMessage('ID zona tidak valid'), handleValidationErrors],
  deleteZone
);

export default router;
