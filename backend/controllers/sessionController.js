import { assertEnum, buildPointWKT, ENUMS, query } from '../config/db.js';
import { calculateFeasibilityScore, getFeasibilityCategory } from '../utils/feasibility.js';
import { getKioskPricing } from '../utils/spatial.js';
import { sendError, sendSuccess } from '../utils/response.js';

export async function getSessions(req, res, next) {
  try {
    const status = req.query.status ? String(req.query.status).trim().toUpperCase() : '';
    const zoneId = req.query.zone_id ? Number(req.query.zone_id) : null;
    const search = req.query.q ? String(req.query.q).trim() : '';

    const conditions = [];
    const params = [];

    if (req.user.role === 'PELAKU_USAHA') {
      conditions.push('bs.requester_user_id = ?');
      params.push(req.user.user_id);
    }

    if (status) {
      assertEnum(status, ENUMS.SESSION_STATUSES, 'status');
      conditions.push('bs.status = ?');
      params.push(status);
    }
    if (zoneId && Number.isInteger(zoneId)) {
      conditions.push('z.zone_id = ?');
      params.push(zoneId);
    }
    if (search) {
      conditions.push(
        '(s.spot_code LIKE ? OR z.zone_name LIKE ? OR inv_u.full_name LIKE ? OR COALESCE(an_u.full_name, "") LIKE ?)'
      );
      params.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await query(
      `SELECT
         bs.session_id,
         bs.user_id,
         bs.investor_id,
         bs.spot_id,
         bs.evaluation_date,
         bs.score,
         bs.review_note,
         bs.status,
         s.spot_code,
         s.status AS spot_status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_id,
         z.zone_name,
         z.commercial_type,
         z.target_market,
         inv.budget AS investor_budget,
         inv.preferred_sector,
         inv_u.full_name AS investor_name,
         inv_u.phone_number AS investor_phone,
         an_u.full_name AS analyst_name
       FROM business_sessions bs
       JOIN business_spots s ON s.spot_id = bs.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       JOIN investors inv ON inv.investor_id = bs.investor_id
       JOIN users inv_u ON inv_u.user_id = inv.user_id
       LEFT JOIN users an_u ON an_u.user_id = bs.user_id
       ${whereClause}
       ORDER BY bs.evaluation_date DESC, bs.session_id DESC`,
      params
    );

    const enriched = rows.map((row) => ({
      ...row,
      score: Number(row.score),
      score_category: getFeasibilityCategory(row.score),
      location: { lat: Number(row.lat), lng: Number(row.lng) },
    }));

    return sendSuccess(res, enriched);
  } catch (err) {
    return next(err);
  }
}

export async function getFeasibilityPreview(req, res, next) {
  try {
    const spotId = Number(req.params.spot_id);
    const spotRows = await query(
      `SELECT
         s.spot_id, s.spot_code, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_id, z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?
         AND s.status <> 'INACTIVE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
       LIMIT 1`,
      [spotId]
    );

    if (spotRows.length === 0) {
      return sendError(res, 'Titik lokasi tidak ditemukan.', 404);
    }

    const spot = spotRows[0];
    const pointWKT = buildPointWKT(spot.lat, spot.lng);

    const nearbyRows = await query(
      `SELECT COUNT(*) AS nearby_count
       FROM business_spots other
       WHERE other.spot_id <> ?
         AND ST_Distance_Sphere(other.location, ST_GeomFromText(?, 4326)) <= 1000`,
      [spotId, pointWKT]
    );

    let preferredSector = req.query.preferred_sector ? String(req.query.preferred_sector).trim() : '';
    if (!preferredSector) {
      const invRows = await query(
        'SELECT preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
        [req.user.user_id]
      );
      preferredSector = invRows[0]?.preferred_sector || spot.commercial_type;
    }

    const feasibility = calculateFeasibilityScore({
      zoneCommercialType: spot.commercial_type,
      preferredSector,
      nearbySpotsCount: Number(nearbyRows[0]?.nearby_count || 0),
      spotStatus: spot.status,
    });

    return sendSuccess(res, {
      spot: {
        spot_id: spot.spot_id,
        spot_code: spot.spot_code,
        status: spot.status,
        zone_id: spot.zone_id,
        zone_name: spot.zone_name,
        commercial_type: spot.commercial_type,
        target_market: spot.target_market,
        location: { lat: Number(spot.lat), lng: Number(spot.lng) },
      },
      feasibility,
    });
  } catch (err) {
    return next(err);
  }
}

export async function getRecommendations(req, res, next) {
  try {
    const invRows = await query(
      'SELECT investor_id, budget, preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
      [req.user.user_id]
    );
    if (invRows.length === 0) {
      return sendError(res, 'Profil Pelaku Usaha belum tersedia. Hubungi Admin.', 400);
    }

    const preferredSector = invRows[0].preferred_sector;
    const budget = Number(invRows[0].budget);

    const spotRows = await query(
      `SELECT
         s.spot_id, s.zone_id, s.spot_code, s.price, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_name, z.commercial_type, z.target_market,
         (
           SELECT COUNT(*)
           FROM business_spots other
           WHERE other.spot_id <> s.spot_id
             AND ST_Distance_Sphere(other.location, s.location) <= 1000
         ) AS nearby_count
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.status = 'AVAILABLE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
         AND LOWER(z.commercial_type) = LOWER(?)`,
      [preferredSector]
    );

    const ranked = spotRows
      .map((row) => {
        const pricing = getKioskPricing(row.spot_code, row.commercial_type);
        const monthlyPrice = row.price === null || row.price === undefined
          ? pricing.monthly_price
          : Number(row.price);
        const feasibility = calculateFeasibilityScore({
          zoneCommercialType: row.commercial_type,
          preferredSector,
          nearbySpotsCount: Number(row.nearby_count || 0),
          spotStatus: row.status,
        });
        return {
          spot_id: row.spot_id,
          zone_id: row.zone_id,
          spot_code: row.spot_code,
          status: row.status,
          location: { lat: Number(row.lat), lng: Number(row.lng) },
          zone_name: row.zone_name,
          commercial_type: row.commercial_type,
          target_market: row.target_market,
          monthly_price: monthlyPrice,
          yearly_price: row.price === null || row.price === undefined
            ? pricing.yearly_price
            : Number((monthlyPrice * 12).toFixed(2)),
          feasibility,
        };
      })
      .filter((spot) => spot.yearly_price <= budget)
      .sort((a, b) => b.feasibility.total_score - a.feasibility.total_score);

    return sendSuccess(res, {
      preferred_sector: preferredSector,
      budget,
      has_profile: invRows.length > 0,
      recommendations: ranked,
    });
  } catch (err) {
    return next(err);
  }
}

export async function createSession(req, res, next) {
  try {
    const spotId = Number(req.body.spot_id);

    const invRows = await query(
      'SELECT investor_id, preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
      [req.user.user_id]
    );

    if (invRows.length === 0) {
      return sendError(
        res,
        'Lengkapi profil investor (anggaran & sektor usaha) terlebih dahulu sebelum mengajukan evaluasi.',
        400
      );
    }

    const investor = invRows[0];

    const spotRows = await query(
      `SELECT
         s.spot_id, s.spot_code, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.commercial_type
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?
         AND s.status <> 'INACTIVE'
         AND (s.requires_listing_fee = 0 OR EXISTS (
           SELECT 1 FROM application_subscriptions a
           WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
             AND a.ends_at > CURRENT_TIMESTAMP
         ))
       LIMIT 1`,
      [spotId]
    );

    if (spotRows.length === 0) {
      return sendError(res, 'Titik lokasi bisnis tidak ditemukan.', 404);
    }

    const spot = spotRows[0];
    const pointWKT = buildPointWKT(spot.lat, spot.lng);

    const nearbyRows = await query(
      `SELECT COUNT(*) AS nearby_count
       FROM business_spots other
       WHERE other.spot_id <> ?
         AND ST_Distance_Sphere(other.location, ST_GeomFromText(?, 4326)) <= 1000`,
      [spotId, pointWKT]
    );

    const feasibility = calculateFeasibilityScore({
      zoneCommercialType: spot.commercial_type,
      preferredSector: investor.preferred_sector,
      nearbySpotsCount: Number(nearbyRows[0]?.nearby_count || 0),
      spotStatus: spot.status,
    });

    // Tetapkan analis default (user_id analis pertama) atau NULL hingga analis meninjau
    const analystRows = await query(
      "SELECT user_id FROM users WHERE role = 'ANALYST' ORDER BY user_id ASC LIMIT 1"
    );
    const defaultAnalystId = analystRows[0]?.user_id || null;

    const result = await query(
      `INSERT INTO business_sessions
         (user_id, requester_user_id, investor_id, spot_id, score, status)
       VALUES (?, ?, ?, ?, ?, 'PENDING')`,
      [defaultAnalystId, req.user.user_id, investor.investor_id, spotId, feasibility.total_score]
    );

    const [created] = await query(
      `SELECT
         bs.session_id, bs.user_id, bs.investor_id, bs.spot_id, bs.evaluation_date, bs.score, bs.status,
         bs.review_note,
         s.spot_code, z.zone_name, z.commercial_type
       FROM business_sessions bs
       JOIN business_spots s ON s.spot_id = bs.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE bs.session_id = ?`,
      [result.insertId]
    );

    return sendSuccess(
      res,
      {
        ...created,
        score: Number(created.score),
        score_category: feasibility.category,
        feasibility,
      },
      'Pengajuan evaluasi kelayakan berhasil dikirim (menunggu tinjauan analis)',
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateSession(req, res, next) {
  try {
    const sessionId = Number(req.params.id);
    const existing = await query('SELECT session_id FROM business_sessions WHERE session_id = ? LIMIT 1', [
      sessionId,
    ]);
    if (existing.length === 0) {
      return sendError(res, 'Sesi evaluasi tidak ditemukan.', 404);
    }

    const score = Number(req.body.score);
    const status = assertEnum(
      String(req.body.status).trim().toUpperCase(),
      ENUMS.SESSION_STATUSES,
      'status'
    );

    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return sendError(res, 'Skor kelayakan harus berada di antara 0 hingga 100.', 400);
    }
    const reviewNote = String(req.body.review_note || '').trim();

    const reviewerId = req.user.role === 'ANALYST' ? req.user.user_id : req.body.user_id || req.user.user_id;

    await query(
      'UPDATE business_sessions SET user_id = ?, score = ?, review_note = ?, status = ? WHERE session_id = ?',
      [reviewerId, Number(score.toFixed(2)), reviewNote || null, status, sessionId]
    );

    const [updated] = await query(
      `SELECT
         bs.session_id, bs.user_id, bs.investor_id, bs.spot_id, bs.evaluation_date, bs.score, bs.review_note, bs.status,
         s.spot_code, z.zone_name, an_u.full_name AS analyst_name
       FROM business_sessions bs
       JOIN business_spots s ON s.spot_id = bs.spot_id
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users an_u ON an_u.user_id = bs.user_id
       WHERE bs.session_id = ?`,
      [sessionId]
    );

    return sendSuccess(
      res,
      {
        ...updated,
        score: Number(updated.score),
        score_category: getFeasibilityCategory(updated.score),
      },
      'Hasil evaluasi berhasil disimpan'
    );
  } catch (err) {
    return next(err);
  }
}

export async function deleteSession(req, res, next) {
  try {
    const sessionId = Number(req.params.id);
    const result = await query('DELETE FROM business_sessions WHERE session_id = ?', [sessionId]);
    if (result.affectedRows === 0) {
      return sendError(res, 'Sesi evaluasi tidak ditemukan.', 404);
    }
    return sendSuccess(res, { session_id: sessionId }, 'Sesi evaluasi berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}
