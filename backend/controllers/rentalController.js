import pool, { query } from '../config/db.js';
import { getKioskPricing } from '../utils/spatial.js';
import { sendError, sendSuccess } from '../utils/response.js';

function rentalSelect(whereClause = '') {
  return `SELECT
      ra.application_id,
      ra.user_id,
      ra.spot_id,
      ra.duration_months,
      ra.status AS application_status,
      ra.requested_at,
      ra.reviewed_at,
      ra.starts_at,
      ra.ends_at,
      u.full_name AS customer_name,
      s.spot_code,
      s.status AS spot_status,
      z.zone_name,
      z.commercial_type,
      rb.bill_id,
      rb.amount,
      rb.due_date,
      rb.status AS bill_status,
      rb.payment_reference,
      rb.payment_submitted_at,
      rb.paid_at
    FROM rental_applications ra
    JOIN users u ON u.user_id = ra.user_id
    JOIN business_spots s ON s.spot_id = ra.spot_id
    JOIN business_zones z ON z.zone_id = s.zone_id
    LEFT JOIN rental_bills rb ON rb.application_id = ra.application_id
    ${whereClause}
    ORDER BY ra.requested_at DESC, ra.application_id DESC`;
}

async function expireEndedRentals() {
  const expired = await query(
    `SELECT DISTINCT spot_id FROM rental_applications
     WHERE status = 'ACTIVE' AND ends_at <= CURRENT_TIMESTAMP`
  );
  for (const { spot_id: spotId } of expired) {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute('SELECT spot_id FROM business_spots WHERE spot_id = ? FOR UPDATE', [spotId]);
      await connection.execute(
        `UPDATE rental_applications
         SET status = 'COMPLETED'
         WHERE spot_id = ? AND status = 'ACTIVE' AND ends_at <= CURRENT_TIMESTAMP`,
        [spotId]
      );
      await connection.execute(
        `UPDATE business_spots s
         SET s.status = 'AVAILABLE'
         WHERE s.spot_id = ? AND s.status = 'OCCUPIED'
           AND NOT EXISTS (
             SELECT 1 FROM rental_applications active
             WHERE active.spot_id = s.spot_id AND active.status = 'ACTIVE'
           )`,
        [spotId]
      );
      await connection.commit();
    } catch (err) {
      await connection.rollback();
      throw err;
    } finally {
      connection.release();
    }
  }
}

export async function listFavorites(req, res, next) {
  try {
    const rows = await query(
      `SELECT s.spot_id, s.zone_id, s.spot_code, s.status,
              ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
              z.zone_name, z.commercial_type, z.target_market
       FROM spot_favorites f
       JOIN business_spots s ON s.spot_id = f.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE f.user_id = ?
         AND s.status <> 'INACTIVE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
       ORDER BY f.created_at DESC`,
      [req.user.user_id]
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function addFavorite(req, res, next) {
  try {
    const spotId = Number(req.params.spot_id);
    const rows = await query(
      `SELECT s.spot_id FROM business_spots s
       WHERE s.spot_id = ? AND s.status <> 'INACTIVE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
       LIMIT 1`,
      [spotId]
    );
    if (rows.length === 0) return sendError(res, 'Kios atau lapak tidak ditemukan.', 404);

    await query(
      'INSERT INTO spot_favorites (user_id, spot_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE spot_id = VALUES(spot_id)',
      [req.user.user_id, spotId]
    );
    return sendSuccess(res, { spot_id: spotId }, 'Kios ditambahkan ke daftar favorit', 201);
  } catch (err) {
    return next(err);
  }
}

export async function removeFavorite(req, res, next) {
  try {
    const spotId = Number(req.params.spot_id);
    await query('DELETE FROM spot_favorites WHERE user_id = ? AND spot_id = ?', [
      req.user.user_id,
      spotId,
    ]);
    return sendSuccess(res, { spot_id: spotId }, 'Kios dihapus dari daftar favorit');
  } catch (err) {
    return next(err);
  }
}

export async function listRentalApplications(req, res, next) {
  try {
    await expireEndedRentals();
    const whereClause = req.user.role === 'PELAKU_USAHA'
      ? 'WHERE ra.user_id = ?'
      : req.user.role === 'INVESTOR'
        ? 'WHERE s.owner_user_id = ?'
        : '';
    const params = ['PELAKU_USAHA', 'INVESTOR'].includes(req.user.role) ? [req.user.user_id] : [];
    const rows = await query(
      rentalSelect(whereClause),
      params
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function createRentalApplication(req, res, next) {
  let connection;
  let transactionStarted = false;
  try {
    const spotId = Number(req.body.spot_id);
    const durationMonths = Number(req.body.duration_months || 1);
    const eligibleSessions = await query(
      `SELECT session_id FROM business_sessions
       WHERE requester_user_id = ? AND spot_id = ? AND status = 'APPROVED'
       LIMIT 1`,
      [req.user.user_id, spotId]
    );
    if (eligibleSessions.length === 0) {
      return sendError(res, 'Selesaikan evaluasi dan dapatkan status layak sebelum mengajukan sewa.', 403);
    }
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [spotRows] = await connection.execute(
      `SELECT s.spot_id, s.status FROM business_spots s
       WHERE s.spot_id = ? AND s.status <> 'INACTIVE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
       FOR UPDATE`,
      [spotId]
    );
    if (spotRows.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Kios atau lapak tidak ditemukan.', 404);
    }
    await connection.execute(
      `UPDATE rental_applications SET status = 'COMPLETED'
       WHERE spot_id = ? AND status = 'ACTIVE' AND ends_at <= CURRENT_TIMESTAMP`,
      [spotId]
    );
    await connection.execute(
      `UPDATE business_spots s SET s.status = 'AVAILABLE'
       WHERE s.spot_id = ? AND s.status = 'OCCUPIED'
         AND NOT EXISTS (
           SELECT 1 FROM rental_applications active
           WHERE active.spot_id = s.spot_id AND active.status = 'ACTIVE'
         )`,
      [spotId]
    );
    const [currentSpot] = await connection.execute(
      'SELECT status FROM business_spots WHERE spot_id = ?',
      [spotId]
    );
    if (currentSpot[0].status !== 'AVAILABLE') {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Kios atau lapak ini tidak tersedia untuk diajukan.', 409);
    }

    const [existing] = await connection.execute(
      `SELECT application_id
       FROM rental_applications
       WHERE user_id = ? AND spot_id = ? AND status IN ('PENDING', 'APPROVED', 'ACTIVE')
       LIMIT 1`,
      [req.user.user_id, spotId]
    );
    if (existing.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Anda sudah memiliki pengajuan sewa aktif untuk kios ini.', 409);
    }

    const [result] = await connection.execute(
      'INSERT INTO rental_applications (user_id, spot_id, duration_months) VALUES (?, ?, ?)',
      [req.user.user_id, spotId, durationMonths]
    );
    await connection.commit();
    transactionStarted = false;
    return sendSuccess(
      res,
      { application_id: result.insertId, spot_id: spotId, duration_months: durationMonths, status: 'PENDING' },
      'Pengajuan sewa berhasil dikirim',
      201
    );
  } catch (err) {
    if (connection && transactionStarted) await connection.rollback();
    return next(err);
  } finally {
    if (connection) connection.release();
  }
}

export async function reviewRentalApplication(req, res, next) {
  let connection;
  let transactionStarted = false;
  try {
    const applicationId = Number(req.params.application_id);
    const status = String(req.body.status || '').toUpperCase();
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [applications] = await connection.execute(
      `SELECT ra.application_id, ra.status, ra.spot_id, ra.duration_months,
              s.owner_user_id,
              s.status AS spot_status, s.spot_code, z.commercial_type
       FROM rental_applications ra
       JOIN business_spots s ON s.spot_id = ra.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE ra.application_id = ?
       FOR UPDATE`,
      [applicationId]
    );
    if (applications.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Pengajuan sewa tidak ditemukan.', 404);
    }

    const application = applications[0];
    if (req.user.role === 'INVESTOR') {
      const [ownerRows] = await connection.execute(
        'SELECT spot_id FROM business_spots WHERE spot_id = ? AND owner_user_id = ? FOR UPDATE',
        [application.spot_id, req.user.user_id]
      );
      if (ownerRows.length === 0) {
        await connection.rollback();
        transactionStarted = false;
        return sendError(res, 'Anda bukan pemilik titik untuk pengajuan ini.', 403);
      }
    }
    if (application.status !== 'PENDING') {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Pengajuan ini sudah ditinjau.', 409);
    }

    if (status === 'APPROVED' && application.spot_status !== 'AVAILABLE') {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Kios sudah tidak tersedia untuk disewakan.', 409);
    }

    await connection.execute(
      `UPDATE rental_applications
       SET status = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP
       WHERE application_id = ?`,
      [status, req.user.user_id, applicationId]
    );

    if (status === 'APPROVED') {
      const [spotPriceRows] = await connection.execute(
        'SELECT price FROM business_spots WHERE spot_id = ?',
        [application.spot_id]
      );
      const monthlyPrice = spotPriceRows[0].price ??
        getKioskPricing(application.spot_code, application.commercial_type).monthly_price;
      const price = Number((monthlyPrice * application.duration_months).toFixed(2));
      await connection.execute(
        `INSERT INTO rental_bills (application_id, amount, due_date)
         VALUES (?, ?, DATE_ADD(CURRENT_DATE, INTERVAL ? MONTH))`,
        [applicationId, price, application.duration_months]
      );
      await connection.execute(
        `UPDATE business_spots SET status = 'RESERVED' WHERE spot_id = ?`,
        [application.spot_id]
      );
    }

    await connection.commit();
    transactionStarted = false;
    return sendSuccess(
      res,
      { application_id: applicationId, status, duration_months: application.duration_months },
      'Pengajuan sewa berhasil ditinjau'
    );
  } catch (err) {
    if (connection && transactionStarted) await connection.rollback();
    return next(err);
  } finally {
    if (connection) connection.release();
  }
}

export async function listRentalBills(req, res, next) {
  try {
    await expireEndedRentals();
    const whereClause = req.user.role === 'PELAKU_USAHA' ? 'WHERE ra.user_id = ?' : '';
    const rows = await query(
      `SELECT rb.bill_id, rb.application_id, rb.amount, rb.due_date, rb.status,
              rb.payment_reference, rb.payment_submitted_at, rb.paid_at, rb.created_at,
              rb.payment_proof_name,
              ra.user_id, ra.status AS application_status,
              ra.duration_months, ra.starts_at, ra.ends_at,
              u.full_name AS customer_name, s.spot_code, z.zone_name
       FROM rental_bills rb
       JOIN rental_applications ra ON ra.application_id = rb.application_id
       JOIN users u ON u.user_id = ra.user_id
       JOIN business_spots s ON s.spot_id = ra.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       ${whereClause}
       ORDER BY rb.created_at DESC, rb.bill_id DESC`,
      req.user.role === 'PELAKU_USAHA' ? [req.user.user_id] : []
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function submitBillPayment(req, res, next) {
  try {
    const billId = Number(req.params.bill_id);
    const reference = String(req.body.payment_reference || '').trim();
    const proofDataUrl = String(req.body.payment_proof_data_url || '');
    const proofMatch = proofDataUrl.match(/^data:(image\/(?:png|jpeg)|application\/pdf);base64,([A-Za-z0-9+/=]+)$/);
    if (!proofMatch || proofDataUrl.length > 4_500_000) {
      return sendError(res, 'Unggah bukti pembayaran PNG, JPG, atau PDF maksimal 3 MB.', 400);
    }
    const proofMime = proofMatch[1];
    const proofBuffer = Buffer.from(proofMatch[2], 'base64');
    const validSignature =
      (proofMime === 'application/pdf' && proofBuffer.subarray(0, 5).toString() === '%PDF-') ||
      (proofMime === 'image/png' && proofBuffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') ||
      (proofMime === 'image/jpeg' && proofBuffer.subarray(0, 3).toString('hex') === 'ffd8ff');
    if (!validSignature || proofBuffer.length === 0 || proofBuffer.length > 3_000_000) {
      return sendError(res, 'Format atau ukuran berkas bukti pembayaran tidak valid.', 400);
    }
    const extension = proofMime === 'application/pdf' ? 'pdf' : proofMime === 'image/png' ? 'png' : 'jpg';
    const result = await query(
      `UPDATE rental_bills rb
       JOIN rental_applications ra ON ra.application_id = rb.application_id
       SET rb.status = 'AWAITING_VERIFICATION',
           rb.payment_reference = ?,
           rb.payment_proof_data = ?,
           rb.payment_proof_mime = ?,
           rb.payment_proof_name = ?,
           rb.payment_submitted_at = CURRENT_TIMESTAMP,
           rb.verified_by = NULL,
           rb.verified_at = NULL
       WHERE rb.bill_id = ? AND ra.user_id = ? AND rb.status IN ('UNPAID', 'REJECTED')`,
      [reference, proofBuffer, proofMime, `bukti-${billId}.${extension}`, billId, req.user.user_id]
    );
    if (result.affectedRows === 0) {
      return sendError(res, 'Tagihan tidak ditemukan atau belum dapat dibayar.', 404);
    }
    return sendSuccess(res, { bill_id: billId }, 'Bukti pembayaran dikirim untuk diverifikasi');
  } catch (err) {
    return next(err);
  }
}

export async function getBillPaymentProof(req, res, next) {
  try {
    const billId = Number(req.params.bill_id);
    const rows = await query(
      `SELECT payment_proof_data, payment_proof_mime, payment_proof_name
       FROM rental_bills WHERE bill_id = ? LIMIT 1`,
      [billId]
    );
    if (rows.length === 0 || !rows[0].payment_proof_data) {
      return sendError(res, 'Bukti pembayaran tidak ditemukan.', 404);
    }
    res.set({
      'Content-Type': rows[0].payment_proof_mime,
      'Content-Disposition': `inline; filename="${rows[0].payment_proof_name}"`,
      'X-Content-Type-Options': 'nosniff',
    });
    return res.send(rows[0].payment_proof_data);
  } catch (err) {
    return next(err);
  }
}

export async function verifyBillPayment(req, res, next) {
  let connection;
  let transactionStarted = false;
  try {
    const billId = Number(req.params.bill_id);
    const status = String(req.body.status || '').toUpperCase();
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;

    const [bills] = await connection.execute(
      `SELECT rb.bill_id, rb.status, ra.application_id, ra.spot_id, ra.duration_months
       FROM rental_bills rb
       JOIN rental_applications ra ON ra.application_id = rb.application_id
       WHERE rb.bill_id = ?
       FOR UPDATE`,
      [billId]
    );
    if (bills.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Tagihan tidak ditemukan.', 404);
    }
    if (bills[0].status !== 'AWAITING_VERIFICATION') {
      await connection.rollback();
      transactionStarted = false;
      return sendError(res, 'Tagihan belum menunggu verifikasi pembayaran.', 409);
    }

    await connection.execute(
      `UPDATE rental_bills
       SET status = ?, verified_by = ?, verified_at = CURRENT_TIMESTAMP,
           paid_at = ${status === 'PAID' ? 'CURRENT_TIMESTAMP' : 'NULL'}
       WHERE bill_id = ?`,
      [status, req.user.user_id, billId]
    );
    if (status === 'PAID') {
      await connection.execute(
        `UPDATE rental_applications
         SET status = 'ACTIVE', starts_at = CURRENT_TIMESTAMP,
             ends_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MONTH)
         WHERE application_id = ?`,
        [bills[0].duration_months, bills[0].application_id]
      );
      await connection.execute(
        `UPDATE business_spots SET status = 'OCCUPIED' WHERE spot_id = ?`,
        [bills[0].spot_id]
      );
    } else {
      await connection.execute(
        `UPDATE rental_applications SET status = 'APPROVED' WHERE application_id = ?`,
        [bills[0].application_id]
      );
      await connection.execute(
        `UPDATE business_spots SET status = 'RESERVED' WHERE spot_id = ?`,
        [bills[0].spot_id]
      );
    }

    await connection.commit();
    transactionStarted = false;
    return sendSuccess(res, { bill_id: billId, status }, 'Verifikasi pembayaran berhasil disimpan');
  } catch (err) {
    if (connection && transactionStarted) await connection.rollback();
    return next(err);
  } finally {
    if (connection) connection.release();
  }
}

export async function getRentalRevenueSummary(req, res, next) {
  try {
    const [summary] = await query(
      `SELECT COUNT(*) AS paid_bills, COALESCE(SUM(amount), 0) AS total_revenue
       FROM rental_bills rb
       JOIN rental_applications ra ON ra.application_id = rb.application_id
       JOIN business_spots s ON s.spot_id = ra.spot_id
       WHERE rb.status = 'PAID'
         ${req.user.role === 'INVESTOR' ? 'AND s.owner_user_id = ?' : ''}`,
      req.user.role === 'INVESTOR' ? [req.user.user_id] : []
    );
    return sendSuccess(res, {
      paid_bills: Number(summary.paid_bills || 0),
      total_revenue: Number(summary.total_revenue || 0),
    });
  } catch (err) {
    return next(err);
  }
}
