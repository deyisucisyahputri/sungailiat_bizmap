import { Router } from 'express';
import { body } from 'express-validator';
import { getMe, login, logout, register } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { handleValidationErrors } from '../middleware/errorHandler.js';

const router = Router();

router.post(
  '/login',
  [
    body('username')
      .trim()
      .notEmpty()
      .withMessage('Username wajib diisi')
      .isLength({ min: 3, max: 50 })
      .withMessage('Username harus 3–50 karakter'),
    body('phone_number')
      .trim()
      .notEmpty()
      .withMessage('Nomor telepon wajib diisi')
      .isLength({ min: 8, max: 15 })
      .withMessage('Nomor telepon harus 8–15 digit'),
    body('password')
      .notEmpty()
      .withMessage('Kata sandi wajib diisi')
      .isLength({ min: 6 })
      .withMessage('Kata sandi minimal 6 karakter'),
    handleValidationErrors,
  ],
  login
);

router.post(
  '/register',
  [
    body('full_name')
      .trim()
      .notEmpty()
      .withMessage('Nama lengkap wajib diisi')
      .isLength({ min: 2, max: 100 })
      .withMessage('Nama lengkap maksimal 100 karakter'),
    body('username')
      .trim()
      .notEmpty()
      .withMessage('Username wajib diisi')
      .matches(/^[a-zA-Z0-9_]{3,50}$/)
      .withMessage('Username hanya boleh berisi huruf, angka, atau garis bawah (3–50 karakter)'),
    body('phone_number')
      .trim()
      .notEmpty()
      .withMessage('Nomor telepon wajib diisi')
      .matches(/^[0-9+]{8,15}$/)
      .withMessage('Format nomor telepon harus berupa 8–15 angka'),
    body('password')
      .notEmpty()
      .withMessage('Kata sandi wajib diisi')
      .isLength({ min: 6, max: 100 })
      .withMessage('Kata sandi minimal 6 karakter'),
    body('role')
      .isIn(['PELAKU_USAHA', 'INVESTOR'])
      .withMessage('Pendaftaran hanya tersedia untuk Pelaku Usaha atau Pemilik Tempat'),
    body('budget')
      .if((value, { req }) => req.body.role === 'PELAKU_USAHA')
      .notEmpty()
      .withMessage('Anggaran wajib diisi untuk akun Pelaku Usaha')
      .isFloat({ min: 0 })
      .withMessage('Anggaran harus berupa angka positif'),
    body('preferred_sector')
      .if((value, { req }) => req.body.role === 'PELAKU_USAHA')
      .trim()
      .notEmpty()
      .withMessage('Sektor yang diminati wajib diisi untuk akun Pelaku Usaha')
      .isLength({ min: 2, max: 50 })
      .withMessage('Sektor pilihan tidak valid'),
    handleValidationErrors,
  ],
  register
);

router.get('/me', authenticate, getMe);
router.post('/logout', logout);

export default router;
