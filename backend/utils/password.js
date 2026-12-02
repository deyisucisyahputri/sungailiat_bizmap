import crypto from 'crypto';

const KEY_LEN = 64;

/**
 * Membuat hash kata sandi aman menggunakan scrypt + salt acak 16-byte.
 * Format tersimpan: "<saltHex>:<derivedKeyHex>"
 */
export function hashPassword(plainPassword) {
  const password = String(plainPassword || '');
  if (password.length < 6) {
    const err = new Error('Kata sandi minimal 6 karakter.');
    err.statusCode = 400;
    throw err;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, KEY_LEN).toString('hex');
  return `${salt}:${derived}`;
}

/**
 * Memverifikasi kata sandi terhadap hash scrypt menggunakan timingSafeEqual.
 */
export function verifyPassword(plainPassword, storedHash) {
  if (!plainPassword || !storedHash || !storedHash.includes(':')) {
    return false;
  }
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expectedBuf = Buffer.from(keyHex, 'hex');
  const actualBuf = crypto.scryptSync(String(plainPassword), salt, KEY_LEN);
  if (expectedBuf.length !== actualBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
