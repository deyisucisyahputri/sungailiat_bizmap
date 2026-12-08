import { query } from '../config/db.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function getAllInvestors(_req, res, next) {
  try {
    const rows = await query(
      `SELECT
         i.investor_id,
         i.user_id,
         i.budget,
         i.preferred_sector,
         u.full_name,
         u.phone_number,
         u.role
       FROM investors i
       JOIN users u ON u.user_id = i.user_id
       WHERE u.role = 'INVESTOR'
       ORDER BY i.investor_id ASC`
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function getMyInvestorProfile(req, res, next) {
  try {
    const rows = await query(
      `SELECT
         i.investor_id,
         i.user_id,
         i.budget,
         i.preferred_sector,
         u.full_name,
         u.phone_number
       FROM investors i
       JOIN users u ON u.user_id = i.user_id
       WHERE i.user_id = ?
       LIMIT 1`,
      [req.user.user_id]
    );

    return sendSuccess(res, rows[0] || null);
  } catch (err) {
    return next(err);
  }
}

export async function createInvestor(req, res, next) {
  try {
    const targetUserId =
      req.user.role === 'ADMIN' && req.body.user_id ? Number(req.body.user_id) : req.user.user_id;
    const budget = Number(req.body.budget);
    const preferredSector = String(req.body.preferred_sector).trim();

    const userRows = await query('SELECT user_id, role FROM users WHERE user_id = ? LIMIT 1', [
      targetUserId,
    ]);
    if (userRows.length === 0) {
      return sendError(res, 'Pengguna terkait tidak ditemukan.', 404);
    }
    if (userRows[0].role !== 'INVESTOR') {
      return sendError(res, 'Profil investasi hanya dapat dibuat untuk akun Pelaku Usaha.', 400);
    }

    const existing = await query('SELECT investor_id FROM investors WHERE user_id = ? LIMIT 1', [
      targetUserId,
    ]);

    if (existing.length > 0) {
      await query(
        'UPDATE investors SET budget = ?, preferred_sector = ? WHERE investor_id = ?',
        [budget, preferredSector, existing[0].investor_id]
      );
      const [updated] = await query(
        `SELECT i.investor_id, i.user_id, i.budget, i.preferred_sector, u.full_name, u.phone_number
         FROM investors i JOIN users u ON u.user_id = i.user_id
         WHERE i.investor_id = ?`,
        [existing[0].investor_id]
      );
      return sendSuccess(res, updated, 'Profil investor berhasil diperbarui');
    }

    const result = await query(
      'INSERT INTO investors (user_id, budget, preferred_sector) VALUES (?, ?, ?)',
      [targetUserId, budget, preferredSector]
    );

    const [created] = await query(
      `SELECT i.investor_id, i.user_id, i.budget, i.preferred_sector, u.full_name, u.phone_number
       FROM investors i JOIN users u ON u.user_id = i.user_id
       WHERE i.investor_id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, created, 'Profil investor berhasil dibuat', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updateInvestor(req, res, next) {
  try {
    const investorId = Number(req.params.id);
    const rows = await query(
      `SELECT i.investor_id, i.user_id, u.role
       FROM investors i
       JOIN users u ON u.user_id = i.user_id
       WHERE i.investor_id = ? LIMIT 1`,
      [investorId]
    );

    if (rows.length === 0) {
      return sendError(res, 'Profil investor tidak ditemukan.', 404);
    }
    if (rows[0].role !== 'INVESTOR') {
      return sendError(res, 'Profil ini bukan milik akun Pelaku Usaha.', 400);
    }

    if (req.user.role !== 'ADMIN' && rows[0].user_id !== req.user.user_id) {
      return sendError(res, 'Anda tidak memiliki izin mengubah profil investor ini.', 403);
    }

    const budget = Number(req.body.budget);
    const preferredSector = String(req.body.preferred_sector).trim();

    await query('UPDATE investors SET budget = ?, preferred_sector = ? WHERE investor_id = ?', [
      budget,
      preferredSector,
      investorId,
    ]);

    const [updated] = await query(
      `SELECT i.investor_id, i.user_id, i.budget, i.preferred_sector, u.full_name, u.phone_number
       FROM investors i JOIN users u ON u.user_id = i.user_id
       WHERE i.investor_id = ?`,
      [investorId]
    );

    return sendSuccess(res, updated, 'Profil investor berhasil diperbarui');
  } catch (err) {
    return next(err);
  }
}

export async function deleteInvestor(req, res, next) {
  try {
    const investorId = Number(req.params.id);
    const result = await query('DELETE FROM investors WHERE investor_id = ?', [investorId]);
    if (result.affectedRows === 0) {
      return sendError(res, 'Profil investor tidak ditemukan.', 404);
    }
    return sendSuccess(res, { investor_id: investorId }, 'Profil investor berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}
