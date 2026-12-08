import pool, { assertEnum, ENUMS, query } from '../config/db.js';
import { hashPassword } from '../utils/password.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function getAllUsers(_req, res, next) {
  try {
    const rows = await query(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at, uc.username
       FROM users u
       LEFT JOIN user_credentials uc ON uc.user_id = u.user_id
       ORDER BY u.user_id ASC`
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function createUser(req, res, next) {
  let connection;
  let transactionStarted = false;
  try {
    const fullName = String(req.body.full_name).trim();
    const phoneNumber = String(req.body.phone_number).trim();
    const role = assertEnum(String(req.body.role || 'PELAKU_USAHA').toUpperCase(), ENUMS.USER_ROLES, 'role');
    const username = String(req.body.username || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [result] = await connection.execute(
      'INSERT INTO users (full_name, phone_number, role) VALUES (?, ?, ?)',
      [fullName, phoneNumber, role]
    );

    const newUserId = result.insertId;

    if (username && password) {
      const passwordHash = hashPassword(password);
      await connection.execute(
        'INSERT INTO user_credentials (user_id, username, password_hash) VALUES (?, ?, ?)',
        [newUserId, username, passwordHash]
      );
    }

    if (role === 'PELAKU_USAHA') {
      await connection.execute(
        'INSERT INTO investors (user_id, budget, preferred_sector) VALUES (?, ?, ?)',
        [newUserId, Number(req.body.budget || 0), String(req.body.preferred_sector || 'Kuliner').trim()]
      );
    }

    const [createdRows] = await connection.execute(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at, uc.username
       FROM users u
       LEFT JOIN user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = ?`,
      [newUserId]
    );

    await connection.commit();
    transactionStarted = false;
    return sendSuccess(res, createdRows[0], 'Pengguna berhasil ditambahkan', 201);
  } catch (err) {
    if (connection && transactionStarted) await connection.rollback();
    return next(err);
  } finally {
    if (connection) connection.release();
  }
}

export async function updateUser(req, res, next) {
  try {
    const userId = Number(req.params.id);
    const existing = await query('SELECT user_id FROM users WHERE user_id = ? LIMIT 1', [userId]);
    if (existing.length === 0) {
      return sendError(res, 'Pengguna tidak ditemukan.', 404);
    }

    const fullName = String(req.body.full_name).trim();
    const phoneNumber = String(req.body.phone_number).trim();
    const role = assertEnum(String(req.body.role).toUpperCase(), ENUMS.USER_ROLES, 'role');

    await query(
      'UPDATE users SET full_name = ?, phone_number = ?, role = ? WHERE user_id = ?',
      [fullName, phoneNumber, role, userId]
    );

    if (role === 'PELAKU_USAHA') {
      const investorRows = await query('SELECT investor_id FROM investors WHERE user_id = ? LIMIT 1', [
        userId,
      ]);
      if (investorRows.length === 0) {
        await query(
          'INSERT INTO investors (user_id, budget, preferred_sector) VALUES (?, 0, ?)',
          [userId, 'Kuliner']
        );
      }
    } else if (role !== 'INVESTOR') {
      await query('UPDATE business_spots SET owner_user_id = NULL WHERE owner_user_id = ?', [userId]);
    }

    const username = req.body.username ? String(req.body.username).trim().toLowerCase() : '';
    const password = req.body.password ? String(req.body.password) : '';

    if (username || password) {
      const credRows = await query('SELECT credential_id, username, password_hash FROM user_credentials WHERE user_id = ? LIMIT 1', [userId]);
      if (credRows.length > 0) {
        const nextUsername = username || credRows[0].username;
        const nextHash = password ? hashPassword(password) : credRows[0].password_hash;
        await query('UPDATE user_credentials SET username = ?, password_hash = ? WHERE user_id = ?', [
          nextUsername,
          nextHash,
          userId,
        ]);
      } else if (username && password) {
        await query(
          'INSERT INTO user_credentials (user_id, username, password_hash) VALUES (?, ?, ?)',
          [userId, username, hashPassword(password)]
        );
      }
    }

    const [updated] = await query(
      `SELECT u.user_id, u.full_name, u.phone_number, u.role, u.created_at, uc.username
       FROM users u
       LEFT JOIN user_credentials uc ON uc.user_id = u.user_id
       WHERE u.user_id = ?`,
      [userId]
    );

    return sendSuccess(res, updated, 'Data pengguna berhasil diperbarui');
  } catch (err) {
    return next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const userId = Number(req.params.id);
    if (userId === req.user.user_id) {
      return sendError(res, 'Tidak dapat menghapus akun yang sedang digunakan.', 400);
    }
    const result = await query('DELETE FROM users WHERE user_id = ?', [userId]);
    if (result.affectedRows === 0) {
      return sendError(res, 'Pengguna tidak ditemukan.', 404);
    }
    return sendSuccess(res, { user_id: userId }, 'Pengguna berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}
