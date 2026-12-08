import { Router } from 'express';
import { body, param } from 'express-validator';
import { createUser, deleteUser, getAllUsers, updateUser } from '../controllers/userController.js';
import { authenticate, authorizeRoles } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.use(authenticate, authorizeRoles('ADMIN'));

router.get('/', getAllUsers);

router.post(
  '/',
  [
    body('full_name').trim().notEmpty().withMessage('Nama lengkap wajib diisi').isLength({ max: 100 }),
    body('username')
      .trim()
      .notEmpty()
      .withMessage('Username wajib diisi')
      .matches(/^[a-zA-Z0-9_]{3,50}$/)
      .withMessage('Username harus 3–50 karakter huruf/angka/_'),
    body('phone_number')
      .trim()
      .notEmpty()
      .withMessage('Nomor telepon wajib diisi')
      .matches(/^[0-9+]{8,15}$/)
      .withMessage('Format nomor telepon harus 8–15 digit'),
    body('password')
      .notEmpty()
      .withMessage('Kata sandi wajib diisi')
      .isLength({ min: 6 })
      .withMessage('Kata sandi minimal 6 karakter'),
    body('role')
      .isIn(['PELAKU_USAHA', 'INVESTOR', 'ANALYST', 'ADMIN', 'TATA_KOTA'])
      .withMessage('Peran pengguna tidak valid'),
    handleValidationErrors,
  ],
  createUser
);

router.put(
  '/:id',
  [
    param('id').isInt({ min: 1 }).withMessage('ID pengguna tidak valid'),
    body('full_name').trim().notEmpty().withMessage('Nama lengkap wajib diisi').isLength({ max: 100 }),
    body('username')
      .optional({ checkFalsy: true })
      .trim()
      .matches(/^[a-zA-Z0-9_]{3,50}$/)
      .withMessage('Username harus 3–50 karakter huruf/angka/_'),
    body('phone_number')
      .trim()
      .notEmpty()
      .withMessage('Nomor telepon wajib diisi')
      .matches(/^[0-9+]{8,15}$/)
      .withMessage('Format nomor telepon harus 8–15 digit'),
    body('password')
      .optional({ checkFalsy: true })
      .isLength({ min: 6 })
      .withMessage('Kata sandi minimal 6 karakter'),
    body('role')
      .isIn(['PELAKU_USAHA', 'INVESTOR', 'ANALYST', 'ADMIN', 'TATA_KOTA'])
      .withMessage('Peran pengguna tidak valid'),
    handleValidationErrors,
  ],
  updateUser
);

router.delete(
  '/:id',
  [param('id').isInt({ min: 1 }).withMessage('ID pengguna tidak valid'), handleValidationErrors],
  deleteUser
);

export default router;
