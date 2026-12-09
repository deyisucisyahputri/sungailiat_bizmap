import { assertEnum, buildPointWKT, ENUMS, query } from '../config/db.js';
import { calculateFeasibilityScore } from '../utils/feasibility.js';
import { sendError, sendSuccess } from '../utils/response.js';
import { formatSpotRow, getSuggestedMonthlyPrice } from '../utils/spatial.js';

const listingFeeCovered = `(s.requires_listing_fee = 0 OR EXISTS (
  SELECT 1 FROM application_subscriptions a
  WHERE a.spot_id = s.spot_id AND a.status = 'ACTIVE'
    AND a.ends_at > CURRENT_TIMESTAMP
))`;

export async function getSuggestedSpotPrice(req, res, next) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const size = Number(req.query.size);
    if (!Number.isFinite(size) || size <= 0) {
      return sendError(res, 'Ukuran tempat harus lebih besar dari 0 m².', 400);
    }

    const zones = await query(
      `SELECT zone_id, zone_name, commercial_type
       FROM business_zones
       WHERE ST_Contains(boundary, ST_GeomFromText(?, 4326)) = 1
       LIMIT 1`,
      [buildPointWKT(lat, lng)]
    );
    if (zones.length === 0) {
      return sendError(res, 'Titik peta harus berada di dalam zona bisnis yang terdaftar.', 400);
    }

    return sendSuccess(res, {
      zone_id: zones[0].zone_id,
      zone_name: zones[0].zone_name,
      commercial_type: zones[0].commercial_type,
      suggested_monthly_price: getSuggestedMonthlyPrice(zones[0].commercial_type, size),
    });
  } catch (err) {
    return next(err);
  }
}

export async function getAllSpots(req, res, next) {
  try {
    const zoneId = req.query.zone_id ? Number(req.query.zone_id) : null;
    const status = req.query.status ? String(req.query.status).trim().toUpperCase() : '';
    const commercialType = req.query.commercial_type ? String(req.query.commercial_type).trim() : '';
    const search = req.query.q ? String(req.query.q).trim() : '';

    const conditions = [];
    const params = [];

    if (zoneId && Number.isInteger(zoneId)) {
      conditions.push('s.zone_id = ?');
      params.push(zoneId);
    }
    if (status) {
      assertEnum(status, ENUMS.SPOT_STATUSES, 'status');
      conditions.push('s.status = ?');
      params.push(status);
    }
    if (req.user?.role === 'INVESTOR') {
      conditions.push(`((s.status <> 'INACTIVE' AND
        ${listingFeeCovered})
        OR s.owner_user_id = ?)`);
      params.push(req.user.user_id);
    } else if (req.user?.role !== 'ADMIN') {
      conditions.push(`s.status <> 'INACTIVE' AND
        ${listingFeeCovered}`);
    }
    if (commercialType) {
      conditions.push('z.commercial_type = ?');
      params.push(commercialType);
    }
    if (search) {
      conditions.push('(s.spot_code LIKE ? OR z.zone_name LIKE ? OR z.commercial_type LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await query(
      `SELECT
         s.spot_id,
         s.zone_id,
         s.spot_code,
         s.name, s.address, s.price, s.size, s.description,
         s.owner_user_id,
         owner.full_name AS owner_name,
         owner.phone_number AS owner_phone,
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users owner ON owner.user_id = s.owner_user_id
       ${whereClause}
       ORDER BY s.spot_id ASC`,
      params
    );

    return sendSuccess(
      res,
      rows.map((row) =>
        formatSpotRow(
          row,
          req.user?.role === 'PELAKU_USAHA' ||
            req.user?.role === 'ADMIN' ||
            (req.user?.role === 'INVESTOR' && row.owner_user_id === req.user.user_id)
        )
      )
    );
  } catch (err) {
    return next(err);
  }
}

export async function getNearestSpots(req, res, next) {
  try {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const limitVal = Math.min(Math.max(parseInt(String(req.query.limit || '5'), 10) || 5, 1), 25);

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return sendError(res, 'Parameter koordinat lat dan lng wajib berupa angka valid.', 400);
    }

    const pointWKT = buildPointWKT(lat, lng);

    const rows = await query(
      `SELECT
         s.spot_id,
         s.zone_id,
         s.spot_code,
         s.name, s.address, s.price, s.size, s.description,
         s.owner_user_id,
         owner.full_name AS owner_name,
         owner.phone_number AS owner_phone,
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market,
         ST_Distance_Sphere(s.location, ST_GeomFromText(?, 4326)) AS distance_meters
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users owner ON owner.user_id = s.owner_user_id
       WHERE s.status = 'AVAILABLE'
         AND ${listingFeeCovered}
       ORDER BY distance_meters ASC
       LIMIT ${limitVal}`,
      [pointWKT]
    );

    return sendSuccess(
      res,
      rows.map((row) =>
        formatSpotRow(
          row,
          req.user?.role === 'PELAKU_USAHA' ||
            req.user?.role === 'ADMIN' ||
            (req.user?.role === 'INVESTOR' && row.owner_user_id === req.user.user_id)
        )
      )
    );
  } catch (err) {
    return next(err);
  }
}

export async function getSpotById(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const rows = await query(
      `SELECT
         s.spot_id,
         s.zone_id,
         s.spot_code,
         s.name, s.address, s.price, s.size, s.description,
         s.owner_user_id,
         owner.full_name AS owner_name,
         owner.phone_number AS owner_phone,
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users owner ON owner.user_id = s.owner_user_id
       WHERE s.spot_id = ?
         AND (
           ? = 'ADMIN'
           OR (s.owner_user_id = ? AND ? = 'INVESTOR')
           OR (s.status <> 'INACTIVE'
             AND ${listingFeeCovered})
         )
       LIMIT 1`,
      [spotId, req.user?.role || '', req.user?.user_id || null, req.user?.role || '']
    );

    if (rows.length === 0) {
      return sendError(res, 'Titik lokasi bisnis tidak ditemukan.', 404);
    }
    if (
      rows[0].status === 'INACTIVE' &&
      req.user?.role !== 'ADMIN' &&
      !(req.user?.role === 'INVESTOR' && rows[0].owner_user_id === req.user.user_id)
    ) {
      return sendError(res, 'Tempat tidak tersedia.', 404);
    }

    const canViewKioskDetails =
      req.user?.role === 'PELAKU_USAHA' ||
      req.user?.role === 'ADMIN' ||
      (req.user?.role === 'INVESTOR' && rows[0].owner_user_id === req.user.user_id);
    const spot = formatSpotRow(rows[0], canViewKioskDetails);

    const nearbyRows = await query(
      `SELECT COUNT(*) AS nearby_count
       FROM business_spots other
       WHERE other.spot_id <> ?
         AND ST_Distance_Sphere(other.location, ST_GeomFromText(?, 4326)) <= 1000`,
      [spotId, buildPointWKT(spot.location.lat, spot.location.lng)]
    );

    let preferredSector = spot.commercial_type;
    if (req.user?.role === 'PELAKU_USAHA') {
      const invRows = await query(
        'SELECT preferred_sector FROM investors WHERE user_id = ? LIMIT 1',
        [req.user.user_id]
      );
      if (invRows.length > 0) {
        preferredSector = invRows[0].preferred_sector;
      }
    }

    const suggestedFeasibility = !canViewKioskDetails
      ? undefined
      : calculateFeasibilityScore({
          zoneCommercialType: spot.commercial_type,
          preferredSector,
          nearbySpotsCount: Number(nearbyRows[0]?.nearby_count || 0),
          spotStatus: spot.status,
        });

    return sendSuccess(res, {
      ...spot,
      nearby_spots_1km: Number(nearbyRows[0]?.nearby_count || 0),
      ...(suggestedFeasibility ? { suggested_feasibility: suggestedFeasibility } : {}),
    });
  } catch (err) {
    return next(err);
  }
}

export async function createSpot(req, res, next) {
  try {
    const zoneId = Number(req.body.zone_id);
    const spotCode = String(req.body.spot_code).trim().toUpperCase();
    const isOwner = req.user.role === 'INVESTOR';
    const status = isOwner
      ? 'INACTIVE'
      : assertEnum(
          String(req.body.status || 'AVAILABLE').trim().toUpperCase(),
          ENUMS.SPOT_STATUSES,
          'status'
        );
    const pointWKT = buildPointWKT(req.body.lat, req.body.lng);
    const name = req.body.name ? String(req.body.name).trim() : null;
    const address = req.body.address ? String(req.body.address).trim() : null;
    const price = req.body.price === undefined ? null : Number(req.body.price);
    const size = req.body.size === undefined ? null : Number(req.body.size);
    const description = req.body.description ? String(req.body.description).trim() : null;

    if (
      isOwner &&
      (!name ||
        !address ||
        !Number.isFinite(price) ||
        price <= 0 ||
        !Number.isFinite(size) ||
        size <= 0)
    ) {
      return sendError(res, 'Nama, alamat, tarif, dan ukuran tempat wajib diisi.', 400);
    }

    const zoneCheck = await query(
      `SELECT zone_id, zone_name, ST_Contains(boundary, ST_GeomFromText(?, 4326)) AS is_inside
       FROM business_zones
       WHERE zone_id = ?
       LIMIT 1`,
      [pointWKT, zoneId]
    );

    if (zoneCheck.length === 0) {
      return sendError(res, 'Zona bisnis tujuan tidak ditemukan.', 404);
    }

    if (Number(zoneCheck[0].is_inside) !== 1) {
      return sendError(
        res,
        `Koordinat titik (${req.body.lat}, ${req.body.lng}) berada di luar poligon zona "${zoneCheck[0].zone_name}". Pastikan titik berada di dalam batas zona.`,
        400
      );
    }

    const result = await query(
      `INSERT INTO business_spots
         (zone_id, owner_user_id, requires_listing_fee, spot_code, name, address, price, size, description, status, location)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ST_GeomFromText(?, 4326))`,
      [
        zoneId,
        isOwner ? req.user.user_id : null,
        isOwner ? 1 : 0,
        spotCode,
        name,
        address,
        price,
        size,
        description,
        status,
        pointWKT,
      ]
    );

    const [created] = await query(
      `SELECT
         s.spot_id, s.zone_id, s.spot_code, s.name, s.address, s.price, s.size, s.description,
         s.owner_user_id, owner.full_name AS owner_name, owner.phone_number AS owner_phone, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users owner ON owner.user_id = s.owner_user_id
       WHERE s.spot_id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, formatSpotRow(created, true), 'Titik lokasi berhasil ditambahkan', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updateSpot(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const existing = await query(
      'SELECT spot_id, owner_user_id, status, requires_listing_fee FROM business_spots WHERE spot_id = ? LIMIT 1',
      [spotId]
    );
    if (existing.length === 0) {
      return sendError(res, 'Titik lokasi tidak ditemukan.', 404);
    }
    if (req.user.role === 'INVESTOR' && existing[0].owner_user_id !== req.user.user_id) {
      return sendError(res, 'Anda bukan pemilik tempat ini.', 403);
    }

    const zoneId = Number(req.body.zone_id);
    const spotCode = String(req.body.spot_code).trim().toUpperCase();
    const requestedStatus = String(req.body.status || existing[0].status).trim().toUpperCase();
    const status = assertEnum(requestedStatus, ENUMS.SPOT_STATUSES, 'status');
    if (
      req.user.role === 'INVESTOR' &&
      requestedStatus !== existing[0].status &&
      (!['AVAILABLE', 'INACTIVE'].includes(existing[0].status) ||
        !['AVAILABLE', 'INACTIVE'].includes(requestedStatus))
    ) {
      return sendError(res, 'Pemilik hanya dapat mengaktifkan atau menonaktifkan tempat.', 403);
    }
    if (
      req.user.role === 'INVESTOR' &&
      requestedStatus === 'AVAILABLE' &&
      Number(existing[0].requires_listing_fee) === 1
    ) {
      const activeSubscriptions = await query(
        `SELECT subscription_id FROM application_subscriptions
         WHERE spot_id = ? AND user_id = ? AND status = 'ACTIVE'
           AND ends_at > CURRENT_TIMESTAMP
         LIMIT 1`,
        [spotId, req.user.user_id]
      );
      if (activeSubscriptions.length === 0) {
        return sendError(res, 'Bayar biaya tayang lapak ini sebelum mengaktifkannya.', 403);
      }
    }
    const pointWKT = buildPointWKT(req.body.lat, req.body.lng);
    const name = req.body.name === undefined ? null : String(req.body.name).trim() || null;
    const address = req.body.address === undefined ? null : String(req.body.address).trim() || null;
    const price = req.body.price === undefined ? null : Number(req.body.price);
    const size = req.body.size === undefined ? null : Number(req.body.size);
    const description = req.body.description === undefined ? null : String(req.body.description).trim() || null;

    const zoneCheck = await query(
      `SELECT zone_id, zone_name, ST_Contains(boundary, ST_GeomFromText(?, 4326)) AS is_inside
       FROM business_zones
       WHERE zone_id = ?
       LIMIT 1`,
      [pointWKT, zoneId]
    );

    if (zoneCheck.length === 0) {
      return sendError(res, 'Zona bisnis tujuan tidak ditemukan.', 404);
    }

    if (Number(zoneCheck[0].is_inside) !== 1) {
      return sendError(
        res,
        `Koordinat titik berada di luar poligon zona "${zoneCheck[0].zone_name}".`,
        400
      );
    }

    await query(
      `UPDATE business_spots
       SET zone_id = ?, spot_code = ?, status = ?, location = ST_GeomFromText(?, 4326),
           name = COALESCE(?, name), address = COALESCE(?, address),
           price = COALESCE(?, price), size = COALESCE(?, size),
           description = COALESCE(?, description)
       WHERE spot_id = ?`,
      [zoneId, spotCode, status, pointWKT, name, address, price, size, description, spotId]
    );

    const [updated] = await query(
      `SELECT
         s.spot_id, s.zone_id, s.spot_code, s.name, s.address, s.price, s.size, s.description,
         s.owner_user_id, owner.full_name AS owner_name, owner.phone_number AS owner_phone, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       LEFT JOIN users owner ON owner.user_id = s.owner_user_id
       WHERE s.spot_id = ?`,
      [spotId]
    );

    return sendSuccess(res, formatSpotRow(updated, true), 'Titik lokasi berhasil diperbarui');
  } catch (err) {
    return next(err);
  }
}

export async function deleteSpot(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const result = await query('DELETE FROM business_spots WHERE spot_id = ?', [spotId]);
    if (result.affectedRows === 0) {
      return sendError(res, 'Titik lokasi tidak ditemukan.', 404);
    }
    return sendSuccess(res, { spot_id: spotId }, 'Titik lokasi berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}

export async function updateSpotProperty(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const fields = ['name', 'address', 'price', 'size', 'description', 'status'];
    const updates = fields.filter((field) => req.body[field] !== undefined);
    if (updates.length === 0) {
      return sendError(res, 'Masukkan setidaknya satu properti yang akan diperbarui.', 400);
    }

    if (req.user.role === 'INVESTOR') {
      const ownerRows = await query(
        'SELECT spot_id, status, requires_listing_fee FROM business_spots WHERE spot_id = ? AND owner_user_id = ? LIMIT 1',
        [spotId, req.user.user_id]
      );
      if (ownerRows.length === 0) {
        return sendError(res, 'Anda bukan pemilik titik ini.', 403);
      }
      if (
        req.body.status !== undefined &&
        req.body.status !== ownerRows[0].status &&
        (!['AVAILABLE', 'INACTIVE'].includes(ownerRows[0].status) ||
          !['AVAILABLE', 'INACTIVE'].includes(req.body.status))
      ) {
        return sendError(res, 'Pemilik hanya dapat mengaktifkan atau menonaktifkan tempat.', 403);
      }
      if (req.body.status === 'AVAILABLE' && Number(ownerRows[0].requires_listing_fee) === 1) {
        const activeSubscriptions = await query(
          `SELECT subscription_id FROM application_subscriptions
           WHERE spot_id = ? AND user_id = ? AND status = 'ACTIVE'
             AND ends_at > CURRENT_TIMESTAMP
           LIMIT 1`,
          [spotId, req.user.user_id]
        );
        if (activeSubscriptions.length === 0) {
          return sendError(res, 'Bayar biaya tayang lapak ini sebelum mengaktifkannya.', 403);
        }
      }
    } else {
      const spotRows = await query('SELECT spot_id FROM business_spots WHERE spot_id = ? LIMIT 1', [spotId]);
      if (spotRows.length === 0) return sendError(res, 'Titik lokasi tidak ditemukan.', 404);
    }

    const values = updates.map((field) => {
      const value = req.body[field];
      return typeof value === 'string' ? value.trim() || null : value;
    });
    const assignments = updates.map((field) => `${field} = ?`).join(', ');
    await query(`UPDATE business_spots SET ${assignments} WHERE spot_id = ?`, [...values, spotId]);

    const [updated] = await query(
      `SELECT s.spot_id, s.zone_id, s.spot_code, s.name, s.address, s.price, s.size,
              s.description, s.status, ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
              z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?`,
      [spotId]
    );
    return sendSuccess(res, formatSpotRow(updated, true), 'Properti titik berhasil diperbarui');
  } catch (err) {
    return next(err);
  }
}

export async function assignSpotOwner(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const userId = Number(req.body.user_id);
    const spots = await query('SELECT spot_id FROM business_spots WHERE spot_id = ? LIMIT 1', [spotId]);
    if (spots.length === 0) return sendError(res, 'Titik lokasi tidak ditemukan.', 404);

    const users = await query('SELECT user_id, role FROM users WHERE user_id = ? LIMIT 1', [userId]);
    if (users.length === 0) return sendError(res, 'Pengguna tidak ditemukan.', 404);
    if (users[0].role !== 'INVESTOR') {
      return sendError(res, 'Pemilik tempat harus memiliki peran Investor.', 400);
    }

    await query(
      'UPDATE business_spots SET owner_user_id = ? WHERE spot_id = ?',
      [userId, spotId]
    );
    return sendSuccess(res, { spot_id: spotId, user_id: userId }, 'Pemilik titik berhasil ditetapkan');
  } catch (err) {
    return next(err);
  }
}

export async function removeSpotOwner(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const result = await query('UPDATE business_spots SET owner_user_id = NULL WHERE spot_id = ?', [spotId]);
    if (result.affectedRows === 0) return sendError(res, 'Pemilik titik tidak ditemukan.', 404);
    return sendSuccess(res, { spot_id: spotId }, 'Pemilik titik berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}
