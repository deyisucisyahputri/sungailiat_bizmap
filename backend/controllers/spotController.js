import { assertEnum, buildPointWKT, ENUMS, query } from '../config/db.js';
import { calculateFeasibilityScore } from '../utils/feasibility.js';
import { sendError, sendSuccess } from '../utils/response.js';
import { formatSpotRow } from '../utils/spatial.js';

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
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       ${whereClause}
       ORDER BY s.spot_id ASC`,
      params
    );

    const canViewKioskDetails = ['PELANGGAN', 'INVESTOR', 'ADMIN'].includes(req.user?.role);
    return sendSuccess(res, rows.map((row) => formatSpotRow(row, canViewKioskDetails)));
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
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market,
         ST_Distance_Sphere(s.location, ST_GeomFromText(?, 4326)) AS distance_meters
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.status = 'AVAILABLE'
       ORDER BY distance_meters ASC
       LIMIT ${limitVal}`,
      [pointWKT]
    );

    const canViewKioskDetails = ['PELANGGAN', 'INVESTOR', 'ADMIN'].includes(req.user?.role);
    return sendSuccess(res, rows.map((row) => formatSpotRow(row, canViewKioskDetails)));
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
         s.status,
         ST_X(s.location) AS lat,
         ST_Y(s.location) AS lng,
         z.zone_name,
         z.commercial_type,
         z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?
       LIMIT 1`,
      [spotId]
    );

    if (rows.length === 0) {
      return sendError(res, 'Titik lokasi bisnis tidak ditemukan.', 404);
    }

    const canViewKioskDetails = ['PELANGGAN', 'INVESTOR', 'ADMIN'].includes(req.user?.role);
    const spot = formatSpotRow(rows[0], canViewKioskDetails);

    const nearbyRows = await query(
      `SELECT COUNT(*) AS nearby_count
       FROM business_spots other
       WHERE other.spot_id <> ?
         AND ST_Distance_Sphere(other.location, ST_GeomFromText(?, 4326)) <= 1000`,
      [spotId, buildPointWKT(spot.location.lat, spot.location.lng)]
    );

    let preferredSector = spot.commercial_type;
    if (req.user) {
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
    const status = assertEnum(
      String(req.body.status || 'AVAILABLE').trim().toUpperCase(),
      ENUMS.SPOT_STATUSES,
      'status'
    );
    const pointWKT = buildPointWKT(req.body.lat, req.body.lng);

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
      `INSERT INTO business_spots (zone_id, spot_code, status, location)
       VALUES (?, ?, ?, ST_GeomFromText(?, 4326))`,
      [zoneId, spotCode, status, pointWKT]
    );

    const [created] = await query(
      `SELECT
         s.spot_id, s.zone_id, s.spot_code, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?`,
      [result.insertId]
    );

    return sendSuccess(res, formatSpotRow(created), 'Titik lokasi berhasil ditambahkan', 201);
  } catch (err) {
    return next(err);
  }
}

export async function updateSpot(req, res, next) {
  try {
    const spotId = Number(req.params.id);
    const existing = await query('SELECT spot_id FROM business_spots WHERE spot_id = ? LIMIT 1', [spotId]);
    if (existing.length === 0) {
      return sendError(res, 'Titik lokasi tidak ditemukan.', 404);
    }

    const zoneId = Number(req.body.zone_id);
    const spotCode = String(req.body.spot_code).trim().toUpperCase();
    const status = assertEnum(
      String(req.body.status || 'AVAILABLE').trim().toUpperCase(),
      ENUMS.SPOT_STATUSES,
      'status'
    );
    const pointWKT = buildPointWKT(req.body.lat, req.body.lng);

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
       SET zone_id = ?, spot_code = ?, status = ?, location = ST_GeomFromText(?, 4326)
       WHERE spot_id = ?`,
      [zoneId, spotCode, status, pointWKT, spotId]
    );

    const [updated] = await query(
      `SELECT
         s.spot_id, s.zone_id, s.spot_code, s.status,
         ST_X(s.location) AS lat, ST_Y(s.location) AS lng,
         z.zone_name, z.commercial_type, z.target_market
       FROM business_spots s
       JOIN business_zones z ON z.zone_id = s.zone_id
       WHERE s.spot_id = ?`,
      [spotId]
    );

    return sendSuccess(res, formatSpotRow(updated), 'Titik lokasi berhasil diperbarui');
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
