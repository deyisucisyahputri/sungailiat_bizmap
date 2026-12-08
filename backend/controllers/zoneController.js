import { buildPolygonWKT, query } from '../config/db.js';
import { sendError, sendSuccess } from '../utils/response.js';
import { formatSpotRow, parseGeoJsonPolygon } from '../utils/spatial.js';

export async function getAllZones(req, res, next) {
  try {
    const commercialType = req.query.commercial_type ? String(req.query.commercial_type).trim() : '';
    const search = req.query.q ? String(req.query.q).trim() : '';

    const conditions = [];
    const params = [];

    if (commercialType) {
      conditions.push('z.commercial_type = ?');
      params.push(commercialType);
    }
    if (search) {
      conditions.push('(z.zone_name LIKE ? OR z.commercial_type LIKE ? OR z.target_market LIKE ?)');
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const rows = await query(
      `SELECT
         z.zone_id,
         z.zone_name,
         z.commercial_type,
         z.target_market,
         ST_AsGeoJSON(z.boundary, 15, 0) AS boundary_geojson,
         z.created_at,
         COUNT(s.spot_id) AS total_spots,
         SUM(CASE WHEN s.status = 'AVAILABLE' THEN 1 ELSE 0 END) AS available_spots
       FROM business_zones z
       LEFT JOIN business_spots s ON s.zone_id = z.zone_id
       ${whereClause}
       GROUP BY z.zone_id
       ORDER BY z.zone_id ASC`,
      params
    );

    const zones = rows.map((row) => ({
      zone_id: row.zone_id,
      zone_name: row.zone_name,
      commercial_type: row.commercial_type,
      target_market: row.target_market,
      boundary: parseGeoJsonPolygon(row.boundary_geojson),
      total_spots: Number(row.total_spots || 0),
      available_spots: Number(row.available_spots || 0),
      created_at: row.created_at,
    }));

    return sendSuccess(res, zones);
  } catch (err) {
    return next(err);
  }
}

export async function getZoneById(req, res, next) {
  try {
    const zoneId = Number(req.params.id);
    const rows = await query(
      `SELECT
         z.zone_id,
         z.zone_name,
         z.commercial_type,
         z.target_market,
         ST_AsGeoJSON(z.boundary, 15, 0) AS boundary_geojson,
         z.created_at
       FROM business_zones z
       WHERE z.zone_id = ?
       LIMIT 1`,
      [zoneId]
    );

    if (rows.length === 0) {
      return sendError(res, 'Zona bisnis tidak ditemukan.', 404);
    }

    const spotRows = await query(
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
       WHERE s.zone_id = ?
       ORDER BY s.spot_id ASC`,
      [zoneId]
    );

    const zone = {
      zone_id: rows[0].zone_id,
      zone_name: rows[0].zone_name,
      commercial_type: rows[0].commercial_type,
      target_market: rows[0].target_market,
      boundary: parseGeoJsonPolygon(rows[0].boundary_geojson),
      created_at: rows[0].created_at,
      spots: spotRows.map((spot) =>
        formatSpotRow(
          spot,
          req.user?.role === 'PELAKU_USAHA' ||
          req.user?.role === 'ADMIN' ||
          (req.user?.role === 'INVESTOR' && spot.owner_user_id === req.user.user_id)
        )
      ),
    };

    return sendSuccess(res, zone);
  } catch (err) {
    return next(err);
  }
}

export async function createZone(req, res, next) {
  try {
    const zoneName = String(req.body.zone_name).trim();
    const commercialType = String(req.body.commercial_type).trim();
    const targetMarket = String(req.body.target_market).trim();
    const polygonWKT = buildPolygonWKT(req.body.boundary);

    const result = await query(
      `INSERT INTO business_zones (zone_name, commercial_type, target_market, boundary)
       VALUES (?, ?, ?, ST_GeomFromText(?, 4326))`,
      [zoneName, commercialType, targetMarket, polygonWKT]
    );

    const [created] = await query(
      `SELECT zone_id, zone_name, commercial_type, target_market, ST_AsGeoJSON(boundary, 15, 0) AS boundary_geojson, created_at
       FROM business_zones WHERE zone_id = ?`,
      [result.insertId]
    );

    return sendSuccess(
      res,
      {
        zone_id: created.zone_id,
        zone_name: created.zone_name,
        commercial_type: created.commercial_type,
        target_market: created.target_market,
        boundary: parseGeoJsonPolygon(created.boundary_geojson),
        total_spots: 0,
        available_spots: 0,
        created_at: created.created_at,
      },
      'Zona bisnis berhasil ditambahkan',
      201
    );
  } catch (err) {
    return next(err);
  }
}

export async function updateZone(req, res, next) {
  try {
    const zoneId = Number(req.params.id);
    const existing = await query('SELECT zone_id FROM business_zones WHERE zone_id = ? LIMIT 1', [zoneId]);
    if (existing.length === 0) {
      return sendError(res, 'Zona bisnis tidak ditemukan.', 404);
    }

    const zoneName = String(req.body.zone_name).trim();
    const commercialType = String(req.body.commercial_type).trim();
    const targetMarket = String(req.body.target_market).trim();

    if (req.body.boundary) {
      const polygonWKT = buildPolygonWKT(req.body.boundary);
      await query(
        `UPDATE business_zones
         SET zone_name = ?, commercial_type = ?, target_market = ?, boundary = ST_GeomFromText(?, 4326)
         WHERE zone_id = ?`,
        [zoneName, commercialType, targetMarket, polygonWKT, zoneId]
      );
    } else {
      await query(
        `UPDATE business_zones
         SET zone_name = ?, commercial_type = ?, target_market = ?
         WHERE zone_id = ?`,
        [zoneName, commercialType, targetMarket, zoneId]
      );
    }

    const [updated] = await query(
      `SELECT zone_id, zone_name, commercial_type, target_market, ST_AsGeoJSON(boundary, 15, 0) AS boundary_geojson, created_at
       FROM business_zones WHERE zone_id = ?`,
      [zoneId]
    );

    return sendSuccess(
      res,
      {
        zone_id: updated.zone_id,
        zone_name: updated.zone_name,
        commercial_type: updated.commercial_type,
        target_market: updated.target_market,
        boundary: parseGeoJsonPolygon(updated.boundary_geojson),
        created_at: updated.created_at,
      },
      'Zona bisnis berhasil diperbarui'
    );
  } catch (err) {
    return next(err);
  }
}

export async function deleteZone(req, res, next) {
  try {
    const zoneId = Number(req.params.id);
    const result = await query('DELETE FROM business_zones WHERE zone_id = ?', [zoneId]);
    if (result.affectedRows === 0) {
      return sendError(res, 'Zona bisnis tidak ditemukan.', 404);
    }
    return sendSuccess(res, { zone_id: zoneId }, 'Zona bisnis berhasil dihapus');
  } catch (err) {
    return next(err);
  }
}
