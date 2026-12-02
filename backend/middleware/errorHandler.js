import { validationResult } from 'express-validator';
import { sendError } from '../utils/response.js';

export function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return sendError(
      res,
      errors.array()[0].msg || 'Data masukan tidak valid.',
      400,
      errors.array().map((e) => ({ field: e.path, message: e.msg }))
    );
  }
  return next();
}

export function notFoundHandler(_req, res) {
  return sendError(res, 'Endpoint API tidak ditemukan.', 404);
}

export function globalErrorHandler(err, _req, res, _next) {
  const statusCode = err.statusCode || 500;
  const message =
    err.code === 'ER_DUP_ENTRY'
      ? 'Data sudah terdaftar (duplikat unik pada database).'
      : err.message || 'Terjadi kesalahan internal pada server.';

  if (statusCode >= 500) {
    console.error('[Sungailiat BizMap API Error]', err);
  }

  return sendError(res, message, statusCode);
}
