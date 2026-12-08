const bcrypt = require('bcryptjs');
const User = require('../models/User');
const HealthProfile = require('../models/HealthProfile');
const { signAuthToken } = require('../middleware/auth');
const { DEMO_USER_DATA } = require('../data/sampleDonors');

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: String(u._id),
    phone: u.phone,
    name: u.name,
    age: u.age,
    gender: u.gender || '',
    bloodGroup: u.bloodGroup,
    guardian: u.guardian,
    location: u.location || { lat: 13.0827, lng: 80.2707 },
    donorOptIn: u.donorOptIn !== false,
    sessionCount: u.sessionCount || 1,
    lastLogin: u.lastLogin
  };
}

async function signup(req, res) {
  try {
    const { name, age, gender, bloodGroup, phone, guardian, password, location } = req.body;
    const cleanPhone = String(phone).trim();
    const existing = await User.findOne({ phone: cleanPhone });
    if (existing) {
      return res.status(409).json({ error: 'Account exists. Please log in.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      phone: cleanPhone,
      name: String(name).trim(),
      age: Number(age),
      gender: gender || '',
      bloodGroup,
      passwordHash,
      guardian: {
        name: String(guardian.name).trim(),
        phone: String(guardian.phone).trim()
      },
      location: location || { lat: 13.0827, lng: 80.2707 },
      donorOptIn: true,
      sessionCount: 1,
      lastLogin: new Date()
    });

    const token = signAuthToken(user._id);
    return res.status(201).json({
      token,
      user: sanitizeUser(user),
      profile: null
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Signup failed.' });
  }
}

async function login(req, res) {
  try {
    const { phone, password } = req.body;
    const cleanPhone = String(phone).trim();
    const user = await User.findOne({ phone: cleanPhone });

    if (!user) {
      return res.status(401).json({ error: 'Phone or password is incorrect' });
    }
    const valid = await bcrypt.compare(String(password), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Phone or password is incorrect' });
    }

    user.sessionCount = (user.sessionCount || 0) + 1;
    user.lastLogin = new Date();
    await user.save();

    const profile = await HealthProfile.findOne({ user: user._id });
    const token = signAuthToken(user._id);
    return res.json({
      token,
      user: sanitizeUser(user),
      profile
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Login failed.' });
  }
}

async function demoLogin(req, res) {
  try {
    let user = await User.findOne({ phone: DEMO_USER_DATA.phone });
    if (!user) {
      const passwordHash = await bcrypt.hash('demo123', 10);
      user = await User.create({
        phone: DEMO_USER_DATA.phone,
        name: DEMO_USER_DATA.name,
        age: DEMO_USER_DATA.age,
        gender: DEMO_USER_DATA.gender,
        bloodGroup: DEMO_USER_DATA.bloodGroup,
        passwordHash,
        guardian: DEMO_USER_DATA.guardian,
        location: DEMO_USER_DATA.location,
        donorOptIn: true,
        sessionCount: 5,
        lastLogin: new Date()
      });
    } else {
      user.sessionCount = (user.sessionCount || 0) + 1;
      user.lastLogin = new Date();
      await user.save();
    }

    const profile = await HealthProfile.findOneAndUpdate(
      { user: user._id },
      {
        user: user._id,
        conditions: DEMO_USER_DATA.profile.conditions,
        emergencies: DEMO_USER_DATA.profile.emergencies,
        medications: DEMO_USER_DATA.profile.medications,
        allergies: DEMO_USER_DATA.profile.allergies,
        riskLevel: DEMO_USER_DATA.profile.riskLevel,
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );

    const token = signAuthToken(user._id);
    return res.json({
      token,
      user: sanitizeUser(user),
      profile
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Demo login failed.' });
  }
}

async function me(req, res) {
  try {
    const profile = await HealthProfile.findOne({ user: req.user._id });
    return res.json({
      user: sanitizeUser(req.user),
      profile
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load account.' });
  }
}

async function quickStart(req, res) {
  try {
    const { name, age, gender, bloodGroup, phone, guardian, location } = req.body;
    const cleanPhone = String(phone).trim();
    let user = await User.findOne({ phone: cleanPhone });

    if (user) {
      user.name = String(name).trim();
      user.age = Number(age);
      user.gender = gender || user.gender || '';
      user.bloodGroup = bloodGroup;
      user.guardian = {
        name: String(guardian.name).trim(),
        phone: String(guardian.phone).trim()
      };
      if (location) user.location = location;
      user.sessionCount = (user.sessionCount || 0) + 1;
      user.lastLogin = new Date();
      await user.save();
    } else {
      const passwordHash = await bcrypt.hash(String(Date.now()) + cleanPhone, 10);
      user = await User.create({
        phone: cleanPhone,
        name: String(name).trim(),
        age: Number(age),
        gender: gender || '',
        bloodGroup,
        passwordHash,
        guardian: {
          name: String(guardian.name).trim(),
          phone: String(guardian.phone).trim()
        },
        location: location || { lat: 13.0827, lng: 80.2707 },
        donorOptIn: true,
        sessionCount: 1,
        lastLogin: new Date()
      });
    }

    const profile = await HealthProfile.findOne({ user: user._id });
    const token = signAuthToken(user._id);
    return res.status(200).json({
      token,
      user: sanitizeUser(user),
      profile
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Could not save user details.' });
  }
}

module.exports = { signup, quickStart, login, demoLogin, me, sanitizeUser };
