function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const x = (lat2 - lat1) * Math.PI / 180;
  const y = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(x / 2) ** 2 +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.sin(y / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function rankHospitals(lat, lng, hospitals) {
  return hospitals
    .map(h => ({
      _id: h._id,
      name: h.name,
      area: h.area,
      phone: h.phone,
      lat: h.lat,
      lng: h.lng,
      dist: Number(haversine(lat, lng, h.lat, h.lng).toFixed(2))
    }))
    .sort((a, b) => a.dist - b.dist);
}

module.exports = { haversine, rankHospitals };

