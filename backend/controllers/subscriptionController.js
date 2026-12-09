import crypto from 'crypto';
import pool, { query } from '../config/db.js';
import { sendError, sendSuccess } from '../utils/response.js';

function midtransBaseUrl() {
  return process.env.MIDTRANS_IS_PRODUCTION === 'true'
    ? 'https://app.midtrans.com'
    : 'https://app.sandbox.midtrans.com';
}

function enabledPayments(method) {
  if (method === 'CREDIT') return ['credit_card'];
  if (method === 'QRIS') return ['qris'];
  return [
    'bank_transfer',
    'bri_epay',
    'bca_klikpay',
    'bca_klikbca',
    'mandiri_clickpay',
    'cimb_clicks',
    'danamon_online',
  ];
}

export async function getApplicationFees(_req, res, next) {
  try {
    const [fees] = await query(
      'SELECT monthly_amount, yearly_amount, updated_at FROM application_fee_settings WHERE setting_id = 1'
    );
    return sendSuccess(res, fees || { monthly_amount: 0, yearly_amount: 0 });
  } catch (err) {
    return next(err);
  }
}

export async function updateApplicationFees(req, res, next) {
  try {
    const monthlyAmount = Number(req.body.monthly_amount);
    const yearlyAmount = Number(req.body.yearly_amount);
    await query(
      `INSERT INTO application_fee_settings (setting_id, monthly_amount, yearly_amount, updated_by)
       VALUES (1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE monthly_amount = VALUES(monthly_amount),
         yearly_amount = VALUES(yearly_amount), updated_by = VALUES(updated_by)`,
      [monthlyAmount, yearlyAmount, req.user.user_id]
    );
    return getApplicationFees(req, res, next);
  } catch (err) {
    return next(err);
  }
}

export async function getMySubscription(req, res, next) {
  try {
    await query(
      `UPDATE application_subscriptions
       SET status = 'EXPIRED'
       WHERE user_id = ? AND status = 'ACTIVE' AND ends_at <= CURRENT_TIMESTAMP`,
      [req.user.user_id]
    );
    await query(
      `UPDATE business_spots s
       JOIN application_subscriptions a ON a.spot_id = s.spot_id
       SET s.status = 'INACTIVE'
       WHERE a.user_id = ? AND a.status = 'EXPIRED' AND s.status = 'AVAILABLE'
         AND s.requires_listing_fee = 1
         AND NOT EXISTS (
           SELECT 1 FROM application_subscriptions active
           WHERE active.spot_id = s.spot_id AND active.status = 'ACTIVE'
             AND active.ends_at > CURRENT_TIMESTAMP
         )`,
      [req.user.user_id]
    );
    const rows = await query(
      `SELECT a.subscription_id, a.spot_id, s.name AS spot_name,
              a.billing_period, a.amount, a.order_id, a.payment_method,
              a.status, a.redirect_url, a.starts_at, a.ends_at, a.created_at
       FROM application_subscriptions a
       LEFT JOIN business_spots s ON s.spot_id = a.spot_id
       WHERE a.user_id = ?
       ORDER BY a.created_at DESC, a.subscription_id DESC`,
      [req.user.user_id]
    );
    return sendSuccess(res, rows);
  } catch (err) {
    return next(err);
  }
}

export async function createSubscriptionCheckout(req, res, next) {
  let connection;
  let subscriptionId;
  let transactionStarted = false;
  try {
    const spotId = Number(req.body.spot_id);
    const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
    if (!serverKey) {
      return sendError(res, 'Gateway Midtrans belum dikonfigurasi. Admin perlu mengatur MIDTRANS_SERVER_KEY.', 503);
    }

    const billingPeriod = String(req.body.billing_period).toUpperCase();
    const paymentMethod = String(req.body.payment_method).toUpperCase();
    const [fees] = await query(
      'SELECT monthly_amount, yearly_amount FROM application_fee_settings WHERE setting_id = 1'
    );
    if (!fees) {
      return sendError(res, 'Biaya aplikasi belum ditetapkan Admin.', 409);
    }
    const amount = Number(
      billingPeriod === 'MONTHLY' ? fees.monthly_amount : fees.yearly_amount
    );
    if (!Number.isFinite(amount) || amount <= 0) {
      return sendError(res, 'Biaya aplikasi untuk periode ini belum ditetapkan Admin.', 409);
    }

    const orderId = `SBM-${req.user.user_id}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    connection = await pool.getConnection();
    await connection.beginTransaction();
    transactionStarted = true;
    const [spots] = await connection.execute(
      'SELECT spot_id, name, requires_listing_fee FROM business_spots WHERE spot_id = ? AND owner_user_id = ? FOR UPDATE',
      [spotId, req.user.user_id]
    );
    if (spots.length === 0) {
      await connection.rollback();
      transactionStarted = false;
      connection.release();
      connection = null;
      return sendError(res, 'Lapak tidak ditemukan atau bukan milik Anda.', 404);
    }
    if (Number(spots[0].requires_listing_fee) !== 1) {
      await connection.rollback();
      transactionStarted = false;
      connection.release();
      connection = null;
      return sendError(res, 'Lapak ini tidak memerlukan biaya tayang.', 409);
    }
    const [existingSubscriptions] = await connection.execute(
      `SELECT subscription_id, status FROM application_subscriptions
       WHERE spot_id = ? AND status IN ('ACTIVE', 'PENDING')
         AND (status = 'PENDING' OR ends_at > CURRENT_TIMESTAMP)
       LIMIT 1`,
      [spotId]
    );
    if (existingSubscriptions.length > 0) {
      await connection.rollback();
      transactionStarted = false;
      connection.release();
      connection = null;
      const message = existingSubscriptions[0].status === 'ACTIVE'
        ? 'Lapak ini sudah memiliki biaya tayang yang aktif.'
        : 'Pembayaran lapak ini masih menunggu. Lanjutkan pembayaran yang sudah dibuat.';
      return sendError(res, message, 409);
    }
    const [inserted] = await connection.execute(
      `INSERT INTO application_subscriptions
        (user_id, spot_id, billing_period, amount, order_id, payment_method, status)
       VALUES (?, ?, ?, ?, ?, ?, 'PENDING')`,
      [req.user.user_id, spotId, billingPeriod, amount, orderId, paymentMethod]
    );
    subscriptionId = inserted.insertId;
    await connection.commit();
    transactionStarted = false;
    connection.release();
    connection = null;

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/$/, '');
    const gatewayResponse = await fetch(`${midtransBaseUrl()}/snap/v1/transactions`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `Basic ${Buffer.from(`${serverKey}:`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        transaction_details: { order_id: orderId, gross_amount: amount },
        customer_details: {
          first_name: req.user.full_name,
          phone: req.user.phone_number,
        },
        item_details: [
          {
            id: `bizmap-${billingPeriod.toLowerCase()}-fee`,
            price: amount,
            quantity: 1,
            name: `Biaya tayang ${billingPeriod === 'MONTHLY' ? 'bulanan' : 'tahunan'}: ${spots[0].name}`.slice(0, 50),
          },
        ],
        enabled_payments: enabledPayments(paymentMethod),
        callbacks: { finish: `${frontendUrl}/?subscription=return` },
      }),
    });

    const payload = await gatewayResponse.json().catch(() => null);
    if (!gatewayResponse.ok || !payload?.token || !payload?.redirect_url) {
      await query(
        `UPDATE application_subscriptions SET status = 'FAILED' WHERE subscription_id = ?`,
        [subscriptionId]
      );
      return sendError(res, 'Midtrans tidak dapat membuat transaksi. Periksa kanal pembayaran dan konfigurasi gateway.', 502);
    }

    await query(
      `UPDATE application_subscriptions
       SET midtrans_token = ?, redirect_url = ?
       WHERE subscription_id = ?`,
      [payload.token, payload.redirect_url, subscriptionId]
    );
    return sendSuccess(res, {
      subscription_id: subscriptionId,
      order_id: orderId,
      redirect_url: payload.redirect_url,
      token: payload.token,
      amount,
      billing_period: billingPeriod,
      payment_method: paymentMethod,
    }, 'Transaksi Midtrans berhasil dibuat', 201);
  } catch (err) {
    if (connection) {
      if (transactionStarted) await connection.rollback();
      connection.release();
    }
    if (subscriptionId) {
      await query(
        `UPDATE application_subscriptions SET status = 'FAILED' WHERE subscription_id = ?`,
        [subscriptionId]
      );
    }
    return next(err);
  }
}

export async function handleMidtransNotification(req, res, next) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!serverKey) {
    return sendError(res, 'Gateway Midtrans belum dikonfigurasi.', 503);
  }

  const { order_id: orderId, status_code: statusCode, gross_amount: grossAmount, signature_key: signature } =
    req.body || {};
  if (!orderId || !statusCode || !grossAmount || !signature) {
    return sendError(res, 'Notifikasi Midtrans tidak lengkap.', 400);
  }

  const expected = crypto
    .createHash('sha512')
    .update(`${orderId}${statusCode}${grossAmount}${serverKey}`)
    .digest();
  let received;
  try {
    received = Buffer.from(signature, 'hex');
  } catch {
    return sendError(res, 'Tanda tangan notifikasi tidak valid.', 403);
  }
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) {
    return sendError(res, 'Tanda tangan notifikasi tidak valid.', 403);
  }

  let connection;
  try {
    connection = await pool.getConnection();
    await connection.beginTransaction();
    const [rows] = await connection.execute(
      `SELECT subscription_id, spot_id, user_id, status, billing_period, amount
       FROM application_subscriptions WHERE order_id = ? FOR UPDATE`,
      [orderId]
    );
    if (rows.length === 0 || Number(rows[0].amount).toFixed(2) !== Number(grossAmount).toFixed(2)) {
      await connection.rollback();
      return sendError(res, 'Transaksi aplikasi tidak ditemukan atau nominal tidak cocok.', 404);
    }

    const transactionStatus = String(req.body.transaction_status || '').toLowerCase();
    const fraudStatus = String(req.body.fraud_status || '').toLowerCase();
    const successful =
      transactionStatus === 'settlement' ||
      (transactionStatus === 'capture' && (!fraudStatus || fraudStatus === 'accept'));

    if (successful && rows[0].status !== 'ACTIVE') {
      const months = rows[0].billing_period === 'YEARLY' ? 12 : 1;
      await connection.execute(
        `UPDATE application_subscriptions
         SET status = 'ACTIVE', starts_at = CURRENT_TIMESTAMP,
             ends_at = DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ? MONTH),
             transaction_id = ?
         WHERE order_id = ?`,
        [months, req.body.transaction_id || null, orderId]
      );
      await connection.execute(
        `UPDATE business_spots
         SET status = 'AVAILABLE'
         WHERE spot_id = ? AND owner_user_id = ? AND status = 'INACTIVE'`,
        [rows[0].spot_id, rows[0].user_id]
      );
    } else if (['deny', 'cancel', 'expire', 'failure'].includes(transactionStatus)) {
      await connection.execute(
        `UPDATE application_subscriptions
         SET status = 'FAILED', transaction_id = ?
         WHERE order_id = ? AND status = 'PENDING'`,
        [req.body.transaction_id || null, orderId]
      );
    }

    await connection.commit();
    return sendSuccess(res, { received: true });
  } catch (err) {
    if (connection) await connection.rollback();
    return next(err);
  } finally {
    if (connection) connection.release();
  }
}
