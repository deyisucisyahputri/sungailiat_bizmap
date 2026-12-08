import { query } from '../config/db.js';
import { sendSuccess } from '../utils/response.js';

export async function getDashboardStats(_req, res, next) {
  try {
    const [[zoneCount]] = [await query('SELECT COUNT(*) AS total FROM business_zones')];
    const [[spotCount]] = [await query('SELECT COUNT(*) AS total FROM business_spots')];
    const [[investorCount]] = [
      await query("SELECT COUNT(*) AS total FROM users WHERE role = 'PELAKU_USAHA'"),
    ];
    const [[avgScoreRow]] = [
      await query('SELECT COALESCE(ROUND(AVG(score), 2), 0) AS avg_score FROM business_sessions'),
    ];

    const spotsByStatusRows = await query(
      'SELECT status, COUNT(*) AS total FROM business_spots GROUP BY status'
    );
    const spotsPerStatus = {
      AVAILABLE: 0,
      OCCUPIED: 0,
      RESERVED: 0,
      INACTIVE: 0,
    };
    for (const row of spotsByStatusRows) {
      spotsPerStatus[row.status] = Number(row.total);
    }

    const sessionsByStatusRows = await query(
      'SELECT status, COUNT(*) AS total FROM business_sessions GROUP BY status'
    );
    const sessionsPerStatus = {
      PENDING: 0,
      APPROVED: 0,
      REJECTED: 0,
    };
    for (const row of sessionsByStatusRows) {
      sessionsPerStatus[row.status] = Number(row.total);
    }

    const spotsPerZone = await query(
      `SELECT
         z.zone_id,
         z.zone_name,
         z.commercial_type,
         COUNT(s.spot_id) AS total_spots,
         SUM(CASE WHEN s.status = 'AVAILABLE' THEN 1 ELSE 0 END) AS available_spots,
         SUM(CASE WHEN s.status = 'OCCUPIED' THEN 1 ELSE 0 END) AS occupied_spots,
         SUM(CASE WHEN s.status = 'RESERVED' THEN 1 ELSE 0 END) AS reserved_spots
       FROM business_zones z
       LEFT JOIN business_spots s ON s.zone_id = z.zone_id
       GROUP BY z.zone_id
       ORDER BY z.zone_id ASC`
    );

    const scoreTrend = await query(
      `SELECT
         bs.session_id,
         DATE_FORMAT(bs.evaluation_date, '%d %b') AS date_label,
         s.spot_code,
         bs.score,
         bs.status
       FROM business_sessions bs
       JOIN business_spots s ON s.spot_id = bs.spot_id
       ORDER BY bs.evaluation_date ASC, bs.session_id ASC
       LIMIT 20`
    );

    return sendSuccess(res, {
      totals: {
        zones: Number(zoneCount.total || 0),
        spots: Number(spotCount.total || 0),
        investors: Number(investorCount.total || 0),
        sessions:
          sessionsPerStatus.PENDING + sessionsPerStatus.APPROVED + sessionsPerStatus.REJECTED,
        average_score: Number(avgScoreRow.avg_score || 0),
      },
      spots_per_status: spotsPerStatus,
      sessions_per_status: sessionsPerStatus,
      spots_per_zone: spotsPerZone.map((r) => ({
        zone_id: r.zone_id,
        zone_name: r.zone_name,
        commercial_type: r.commercial_type,
        total_spots: Number(r.total_spots || 0),
        available_spots: Number(r.available_spots || 0),
        occupied_spots: Number(r.occupied_spots || 0),
        reserved_spots: Number(r.reserved_spots || 0),
      })),
      score_trend: scoreTrend.map((r) => ({
        session_id: r.session_id,
        date_label: r.date_label,
        spot_code: r.spot_code,
        score: Number(r.score),
        status: r.status,
      })),
    });
  } catch (err) {
    return next(err);
  }
}
