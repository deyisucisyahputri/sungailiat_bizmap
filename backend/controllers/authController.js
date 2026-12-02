import { query } from '../config/db.js';
import { signAuthToken } from '../middleware/auth.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function login(req, res, next) {
  try {
    const username = String(req.body.username || '').trim();
    const phoneNumber = String(req.body.phone_number || '').trim();
    const password = String(req.body.password || '');

    const rows = await query(
      `SELECT
         u.user_id,
         u.full_name,
         u.phone_number,
         u.role,
         u.created_at,
         uc.username,
         uc.password_hash
       FROM users u
       JOIN user_credentials uc ON uc.user_id = u.user_id
       WHERE LOWER(uc.username) = LOWER(?) AND u.phone_number = ?
       LIMIT 1`,
      [username, phoneNumber]
    );

    if (rows.length === 0) {
      return sendError(
        res,
        'Kombinasi username dan nomor telepon tidak ditemukan.',
        401
      );
    }

    const row = rows[0];
    if (!verifyPassword(password, row.password_hash)) {
      return sendError(res, 'Kata sandi tidak sesuai.', 401);
    }

    const user = {
      user_id: row.user_id,
      full_name: row.full_name,
      username: row.username,
      phone_number: row.phone_number,
      role: row.role,
      created_at: row.created_at,
    };

    const investorRows = await query(
      'SELECT investor_id, user_id, budget, preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
      [user.user_id]
    );

    const token = signAuthToken(user);
    return sendSuccess(
      res,
      {
        token,
        user,
        investor: investorRows[0] || null,
      },
      'Berhasil masuk ke Sungailiat BizMap'
    );
  } catch (err) {
    return next(err);
  }
}

export async function register(req, res, next) {
  try {
    const fullName = String(req.body.full_name || '').trim();
    const username = String(req.body.username || '').trim().toLowerCase();
    const phoneNumber = String(req.body.phone_number || '').trim();
    const password = String(req.body.password || '');
    const budget = req.body.budget !== undefined ? Number(req.body.budget) : 150000000;
    const preferredSector = String(req.body.preferred_sector || 'Kuliner').trim();

    const existingPhone = await query('SELECT user_id FROM users WHERE phone_number = ? LIMIT 1', [
      phoneNumber,
    ]);
    if (existingPhone.length > 0) {
      return sendError(res, 'Nomor telepon sudah terdaftar. Silakan masuk.', 409);
    }

    const existingUsername = await query(
      'SELECT credential_id FROM user_credentials WHERE LOWER(username) = LOWER(?) LIMIT 1',
      [username]
    );
    if (existingUsername.length > 0) {
      return sendError(res, 'Username sudah digunakan. Pilih username lain.', 409);
    }

    const passwordHash = hashPassword(password);

    // Pendaftaran publik hanya diperbolehkan untuk peran INVESTOR
    const insertUser = await query(
      'INSERT INTO users (full_name, phone_number, role) VALUES (?, ?, ?)',
      [fullName, phoneNumber, 'INVESTOR']
    );

    const newUserId = insertUser.insertId;

    await query(
      'INSERT INTO user_credentials (user_id, username, password_hash) VALUES (?, ?, ?)',
      [newUserId, username, passwordHash]
    );

    await query(
      'INSERT INTO investors (user_id, budget, preferred_sector) VALUES (?, ?, ?)',
      [newUserId, budget, preferredSector]
    );

    const [userRow] = await query(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at, uc.username
       FROM users u
       LEFT JOIN user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = ?`,
      [newUserId]
    );
    const [investor] = await query(
      'SELECT investor_id, user_id, budget, preferred_sector FROM investors WHERE user_id = ?',
      [newUserId]
    );

    const token = signAuthToken(userRow);
    return sendSuccess(
      res,
      {
        token,
        user: userRow,
        investor: investor || null,
      },
      'Pendaftaran investor berhasil',
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function getMe(req, res, next) {
  try {
    const rows = await query(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at, uc.username
       FROM users u
       LEFT JOIN user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = ? LIMIT 1`,
      [req.user.user_id]
    );

    if (rows.length === 0) {
      return sendError(res, 'Pengguna tidak ditemukan.', 404);
    }

    const investorRows = await query(
      'SELECT investor_id, user_id, budget, preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
      [req.user.user_id]
    );

    return sendSuccess(res, {
      user: rows[0],
      investor: investorRows[0] || null,
    });
  } catch (err) {
    return next(err);
  }
}

export async function logout(_req, res) {
  return sendSuccess(res, { logged_out: true }, 'Berhasil keluar dari akun.');
}
