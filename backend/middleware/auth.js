import crypto from 'crypto';
import jwt from 'jsonwebtoken';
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

export function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendError(res, 'Akses ditolak. Silakan masuk terlebih dahulu.', 401);
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return sendError(res, 'Token autentikasi tidak ditemukan.', 401);
  }

  try {
    const decoded = jwt.verify(token, getJwtSecret());
    req.user = decoded;
    return next();
  } catch {
    return sendError(res, 'Sesi masuk tidak valid atau sudah kedaluwarsa.', 401);
  }
}

export function optionalAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      try {
        req.user = jwt.verify(token, getJwtSecret());
      } catch {
        req.user = undefined;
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
