const Hospital = require('../models/Hospital');
const HealthProfile = require('../models/HealthProfile');
const EmergencyEvent = require('../models/EmergencyEvent');
const AuditLog = require('../models/AuditLog');
const { rankHospitals } = require('../services/geoService');
const { sendGuardianEmergencyAlert } = require('../services/twilioService');
const { CHENNAI_HOSPITALS } = require('../data/hospitals');

const COND_LABELS = {
  heart: '❤️ Heart Disease', diabetes: '💉 Diabetes', bp: '🩺 Hypertension',
  asthma: '🌬️ Asthma', kidney: '🫘 Kidney Disease', stroke: '🧠 Stroke History',
  copd: '💨 COPD', thyroid: '⚗️ Thyroid', cancer: '🔬 Cancer',
  epilepsy: '⚡ Epilepsy', anemia: '🩸 Anemia'
};

const EMG_LABELS = {
  mi: '🚨 Heart Attack', stroke_e: '🧠 Stroke', seizure: '⚡ Seizure',
  surgery: '🔪 Major Surgery', icu: '🏥 ICU Admission', accident: '🚗 Accident'
};

async function getHospitals(req, res) {
  try {
    const lat = Number(req.query.lat || 13.0827);
    const lng = Number(req.query.lng || 80.2707);
    let hospitals = await Hospital.find({});
    if (!hospitals || hospitals.length === 0) {
      hospitals = CHENNAI_HOSPITALS;
    }
    const ranked = rankHospitals(lat, lng, hospitals);
    return res.json({ hospitals: ranked, coords: { lat, lng } });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load hospitals.' });
  }
}

async function triggerSos(req, res) {
  try {
    const lat = Number(req.body.lat || 13.0827);
    const lng = Number(req.body.lng || 80.2707);

    // Save last-known location
    req.user.location = { lat, lng };
    await req.user.save();

    let hospitals = await Hospital.find({});
    if (!hospitals || hospitals.length === 0) hospitals = CHENNAI_HOSPITALS;
    const ranked = rankHospitals(lat, lng, hospitals);
    const hospital = req.body.hospital || ranked[0];

    const profile = await HealthProfile.findOne({ user: req.user._id });
    const guardianAlert = await sendGuardianEmergencyAlert({
      user: req.user,
      profile,
      hospital
    });

    await EmergencyEvent.create({
      user: req.user._id,
      triggerSource: 'sos-button',
      ruleId: 'sos-manual',
      title: 'Manual SOS Emergency Dispatch',
      hospitalName: hospital?.name || '',
      hospitalPhone: hospital?.phone || '',
      coords: { lat, lng },
      emergencyNumbers: ['112', '108'],
      guardianNotified: Boolean(guardianAlert?.sent),
      guardianDeliveryMode: guardianAlert?.mode || 'simulated',
      status: 'sos-dispatched'
    }).catch(() => {});

    await AuditLog.create({
      user: req.user._id,
      action: 'sos:dispatch',
      resource: 'emergency_events',
      status: 'warning',
      emergencyDetected: true,
      detail: `SOS dispatched for ${hospital?.name || 'nearest hospital'}`
    }).catch(() => {});

    const cs = (profile?.conditions || []).map(id => COND_LABELS[id] || id).join(', ');
    const es = (profile?.emergencies || []).map(id => EMG_LABELS[id] || id).join(', ');
    const medicalAlert = {
      name: req.user.name,
      age: req.user.age,
      bloodGroup: req.user.bloodGroup,
      conditions: cs,
      emergencies: es,
      medications: (profile?.medications || []).join(', '),
      allergies: profile?.allergies || '',
      riskLevel: profile?.riskLevel || 'LOW'
    };

    return res.json({
      hospital,
      hospitals: ranked,
      guardianAlert,
      medicalAlert
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'SOS dispatch failed.' });
  }
}

module.exports = { getHospitals, triggerSos };
