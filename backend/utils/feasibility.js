/**
 * Menghitung skor kelayakan lokasi bisnis (0 - 100) berdasarkan:
 * 1. Kesesuaian Sektor (40%): zone.commercial_type vs investor.preferred_sector
 * 2. Aksesibilitas / Keramaian (35%): jumlah titik bisnis lain dalam radius 1 km (normalisasi maks 5 titik = 100)
 * 3. Ketersediaan Lokasi (25%): AVAILABLE = 100, RESERVED = 40, OCCUPIED = 0
 */
export function calculateFeasibilityScore({
  zoneCommercialType,
  preferredSector,
  nearbySpotsCount,
  spotStatus,
}) {
  const normalizedZoneSector = String(zoneCommercialType || '').trim().toLowerCase();
  const normalizedPreferred = String(preferredSector || '').trim().toLowerCase();

  let sectorRawScore = 35;
  if (normalizedZoneSector && normalizedPreferred) {
    if (normalizedZoneSector === normalizedPreferred) {
      sectorRawScore = 100;
    } else if (
      normalizedZoneSector.includes(normalizedPreferred) ||
      normalizedPreferred.includes(normalizedZoneSector)
    ) {
      sectorRawScore = 75;
    }
  }

  const cappedNearby = Math.min(Math.max(Number(nearbySpotsCount) || 0, 0), 5);
  const accessibilityRawScore = Math.round((cappedNearby / 5) * 100);

  let availabilityRawScore = 0;
  if (spotStatus === 'AVAILABLE') {
    availabilityRawScore = 100;
  } else if (spotStatus === 'RESERVED') {
    availabilityRawScore = 40;
  } else {
    availabilityRawScore = 0;
  }

  const sectorWeighted = Number((sectorRawScore * 0.4).toFixed(2));
  const accessibilityWeighted = Number((accessibilityRawScore * 0.35).toFixed(2));
  const availabilityWeighted = Number((availabilityRawScore * 0.25).toFixed(2));
  const totalScore = Number((sectorWeighted + accessibilityWeighted + availabilityWeighted).toFixed(2));

  return {
    total_score: totalScore,
    category: getFeasibilityCategory(totalScore),
    breakdown: {
      sector_match: {
        weight: 0.4,
        raw_score: sectorRawScore,
        weighted_score: sectorWeighted,
        matched: normalizedZoneSector === normalizedPreferred,
        zone_sector: zoneCommercialType,
        preferred_sector: preferredSector || '-',
      },
      accessibility: {
        weight: 0.35,
        raw_score: accessibilityRawScore,
        weighted_score: accessibilityWeighted,
        nearby_spots_1km: Number(nearbySpotsCount) || 0,
      },
      availability: {
        weight: 0.25,
        raw_score: availabilityRawScore,
        weighted_score: availabilityWeighted,
        spot_status: spotStatus,
      },
    },
  };
}

export function getFeasibilityCategory(score) {
  const val = Number(score);
  if (val >= 75) return 'Sangat Layak';
  if (val >= 50) return 'Layak';
  return 'Kurang Layak';
}
