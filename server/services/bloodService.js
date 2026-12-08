const { haversine } = require('./geoService');

const BLOOD_COMPATIBILITY = {
  'O-': ['O-'],
  'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'],
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'],
  'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
};

function findMatchingDonors({ users, requesterId, bloodGroup, lat, lng, maxKm = 10 }) {
  const candidates = users.filter(u =>
    String(u._id) !== String(requesterId) &&
    u.donorOptIn !== false
  );

  const withDistance = candidates.map(u => {
    const uLat = u.location?.lat ?? 13.0827;
    const uLng = u.location?.lng ?? 80.2707;
    const dist = Number(haversine(lat, lng, uLat, uLng).toFixed(1));
    return { user: u, dist };
  }).filter(item => item.dist <= maxKm);

  const exactMatches = withDistance.filter(item => item.user.bloodGroup === bloodGroup);
  if (exactMatches.length > 0) {
    return {
      expandedCompatibility: false,
      donors: exactMatches
        .sort((a, b) => a.dist - b.dist)
        .map(({ user, dist }) => ({
          donor: user._id,
          name: user.name,
          phone: user.phone,
          bloodGroup: user.bloodGroup,
          dist,
          status: 'pending'
        }))
    };
  }

  // Fallback to compatible blood types
  const compatibleTypes = BLOOD_COMPATIBILITY[bloodGroup] || [bloodGroup];
  const compatibleMatches = withDistance.filter(item => compatibleTypes.includes(item.user.bloodGroup));

  return {
    expandedCompatibility: true,
    donors: compatibleMatches
      .sort((a, b) => a.dist - b.dist)
      .map(({ user, dist }) => ({
        donor: user._id,
        name: user.name,
        phone: user.phone,
        bloodGroup: user.bloodGroup,
        dist,
        status: 'pending'
      }))
  };
}

module.exports = { BLOOD_COMPATIBILITY, findMatchingDonors };
