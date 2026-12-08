export function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const x = (lat2 - lat1) * Math.PI / 180;
  const y = (lng2 - lng1) * Math.PI / 180;
  const e = Math.sin(x / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(y / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(e), Math.sqrt(1 - e));
}

export function findNearestHospitalLocal(lat, lng, hospitals) {
  return [...hospitals]
    .map(h => ({ ...h, dist: Number(haversine(lat, lng, h.lat, h.lng).toFixed(2)) }))
    .sort((a, b) => a.dist - b.dist)[0];
}
