const INDIAN_PHONE_RE = /^[6-9]\d{9}$/;
const BLOOD_GROUPS = new Set(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);

function validateSignup(req, res, next) {
  const { name, age, bloodGroup, phone, guardian, password } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  const numAge = Number(age);
  if (!numAge || numAge < 1 || numAge > 120) {
    return res.status(400).json({ error: 'Age must be between 1 and 120.' });
  }
  if (!BLOOD_GROUPS.has(bloodGroup)) {
    return res.status(400).json({ error: 'Valid blood group is required.' });
  }
  if (!INDIAN_PHONE_RE.test(String(phone || '').trim())) {
    return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
  }
  if (!guardian?.name || !String(guardian.name).trim()) {
    return res.status(400).json({ error: 'Guardian name is required.' });
  }
  if (!INDIAN_PHONE_RE.test(String(guardian?.phone || '').trim())) {
    return res.status(400).json({ error: 'Enter a valid 10-digit guardian mobile number.' });
  }
  if (!password || String(password).length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  next();
}

function validateLogin(req, res, next) {
  const { phone, password } = req.body || {};
  if (!INDIAN_PHONE_RE.test(String(phone || '').trim()) || !password) {
    return res.status(400).json({ error: 'Phone or password is incorrect.' });
  }
  next();
}

function validateSos(req, res, next) {
  const { lat, lng } = req.body || {};
  if (lat !== undefined && (Number.isNaN(Number(lat)) || Number(lat) < -90 || Number(lat) > 90)) {
    return res.status(400).json({ error: 'Invalid latitude coordinate.' });
  }
  if (lng !== undefined && (Number.isNaN(Number(lng)) || Number(lng) < -180 || Number(lng) > 180)) {
    return res.status(400).json({ error: 'Invalid longitude coordinate.' });
  }
  next();
}

function validateChat(req, res, next) {
  const { text, imageBase64 } = req.body || {};
  if ((!text || !String(text).trim()) && !imageBase64) {
    return res.status(400).json({ error: 'Please provide symptom text or an image.' });
  }
  next();
}

function validateQuickStart(req, res, next) {
  const { name, age, bloodGroup, phone, guardian } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Full name is required.' });
  }
  const numAge = Number(age);
  if (!numAge || numAge < 1 || numAge > 120) {
    return res.status(400).json({ error: 'Age must be between 1 and 120.' });
  }
  if (!BLOOD_GROUPS.has(bloodGroup)) {
    return res.status(400).json({ error: 'Valid blood group is required.' });
  }
  if (!INDIAN_PHONE_RE.test(String(phone || '').trim())) {
    return res.status(400).json({ error: 'Enter a valid 10-digit Indian mobile number.' });
  }
  if (!guardian?.name || !String(guardian.name).trim()) {
    return res.status(400).json({ error: 'Guardian name is required.' });
  }
  if (!INDIAN_PHONE_RE.test(String(guardian?.phone || '').trim())) {
    return res.status(400).json({ error: 'Enter a valid 10-digit guardian mobile number.' });
  }
  next();
}

module.exports = {
  INDIAN_PHONE_RE,
  BLOOD_GROUPS,
  validateSignup,
  validateQuickStart,
  validateLogin,
  validateSos,
  validateChat
};
