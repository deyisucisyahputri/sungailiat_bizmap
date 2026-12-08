import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { sendError } from '../utils/response.js';

const runtimeFallbackSecret = crypto.randomBytes(32).toString('hex');

export function getJwtSecret() {
  const envSecret = process.env.JWT_SECRET && process.env.JWT_SECRET.trim();
  return envSecret || runtimeFallbackSecret;
}

export function signAuthToken(user) {
  return jwt.sign(
    {
      user_id: user.user_id,
      phone_number: user.phone_number,
      full_name: user.full_name,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: '24h' }
  );
}

export async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'Akses ditolak. Silakan masuk terlebih dahulu.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return sendError(res, 'Token autentikasi tidak ditemukan.', 401);
  }

  let decoded;
  try {
    decoded = jwt.verify(token, getJwtSecret());
  } catch {
    return sendError(res, 'Sesi masuk tidak valid atau sudah kedaluwarsa.', 401);
  }

  try {
    const rows = await query(
      'SELECT user_id, full_name, phone_number, role FROM users WHERE user_id = ? LIMIT 1',
      [decoded.user_id]
    );
    if (rows.length === 0) {
      return sendError(res, 'Akun tidak lagi tersedia.', 401);
    }
    req.user = { ...decoded, ...rows[0] };
    return next();
  } catch (err) {
    return next(err);
  }
}

export async function optionalAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      let decoded;
      try {
        decoded = jwt.verify(token, getJwtSecret());
      } catch {
        return next();
      }
      try {
        const rows = await query(
          'SELECT user_id, full_name, phone_number, role FROM users WHERE user_id = ? LIMIT 1',
          [decoded.user_id]
        );
        if (rows.length > 0) req.user = { ...decoded, ...rows[0] };
      } catch (err) {
        return next(err);
      }
    }
  }
  return next();
}

export function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return sendError(res, 'Akses ditolak. Autentikasi diperlukan.', 401);
    }
    if (!allowedRoles.includes(req.user.role)) {
      return sendError(
        res,
        `Akses ditolak. Peran ${req.user.role} tidak memiliki izin untuk aksi ini.`,
        403
      );
    }
    return next();
  };
}
