const HealthProfile = require('../models/HealthProfile');

const HIGH_CONDITIONS = new Set(['heart', 'diabetes', 'bp', 'kidney', 'stroke', 'copd', 'cancer']);
const MEDIUM_CONDITIONS = new Set(['asthma', 'thyroid', 'epilepsy']);

function calculateRiskLevel({ conditions = [], emergencies = [], age = 0 }) {
  if (conditions.length === 0 && emergencies.length === 0) return 'LOW';
  const hasHighCond = conditions.some(id => HIGH_CONDITIONS.has(id));
  if (hasHighCond || emergencies.length > 0 || Number(age) > 65) return 'HIGH';
  const hasMedCond = conditions.some(id => MEDIUM_CONDITIONS.has(id));
  if (hasMedCond || Number(age) > 50) return 'MEDIUM';
  return 'LOW';
}

async function getProfile(req, res) {
  try {
    const profile = await HealthProfile.findOne({ user: req.user._id });
    return res.json({ profile });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to fetch health profile.' });
  }
}

async function updateProfile(req, res) {
  try {
    const conditions = Array.isArray(req.body.conditions) ? req.body.conditions : [];
    const emergencies = Array.isArray(req.body.emergencies) ? req.body.emergencies : [];
    const medications = Array.isArray(req.body.medications) ? req.body.medications.filter(Boolean) : [];
    const allergies = String(req.body.allergies || '').trim();
    const riskLevel = calculateRiskLevel({ conditions, emergencies, age: req.user.age });

    if (typeof req.body.donorOptIn === 'boolean') {
      req.user.donorOptIn = req.body.donorOptIn;
      await req.user.save();
    }

    const profile = await HealthProfile.findOneAndUpdate(
      { user: req.user._id },
      {
        user: req.user._id,
        conditions,
        emergencies,
        medications,
        allergies,
        riskLevel,
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );

    return res.json({ profile });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to save health profile.' });
  }
}

module.exports = { getProfile, updateProfile, calculateRiskLevel };
