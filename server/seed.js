require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const bcrypt = require('bcryptjs');
const { connectDB } = require('./config/db');
const User = require('./models/User');
const HealthProfile = require('./models/HealthProfile');
const Hospital = require('./models/Hospital');
const { CHENNAI_HOSPITALS } = require('./data/hospitals');
const { DEMO_USER_DATA, SAMPLE_DONORS } = require('./data/sampleDonors');

async function ensureSeeded() {
  // 1. Seed Hospitals
  const hospCount = await Hospital.countDocuments();
  if (hospCount === 0) {
    await Hospital.insertMany(CHENNAI_HOSPITALS);
    console.log(`[Seed] Inserted ${CHENNAI_HOSPITALS.length} Chennai hospitals.`);
  }

  // 2. Seed Demo User (Arjun Kumar)
  let demoUser = await User.findOne({ phone: DEMO_USER_DATA.phone });
  if (!demoUser) {
    const passwordHash = await bcrypt.hash('demo123', 10);
    demoUser = await User.create({
      phone: DEMO_USER_DATA.phone,
      name: DEMO_USER_DATA.name,
      age: DEMO_USER_DATA.age,
      gender: DEMO_USER_DATA.gender,
      bloodGroup: DEMO_USER_DATA.bloodGroup,
      passwordHash,
      guardian: DEMO_USER_DATA.guardian,
      location: DEMO_USER_DATA.location,
      donorOptIn: DEMO_USER_DATA.donorOptIn,
      sessionCount: DEMO_USER_DATA.sessionCount,
      lastLogin: new Date()
    });

    await HealthProfile.findOneAndUpdate(
      { user: demoUser._id },
      {
        user: demoUser._id,
        conditions: DEMO_USER_DATA.profile.conditions,
        emergencies: DEMO_USER_DATA.profile.emergencies,
        medications: DEMO_USER_DATA.profile.medications,
        allergies: DEMO_USER_DATA.profile.allergies,
        riskLevel: DEMO_USER_DATA.profile.riskLevel,
        updatedAt: new Date()
      },
      { upsert: true, new: true }
    );
    console.log('[Seed] Created demo user: Arjun Kumar (9876543210).');
  }

  // 3. Seed Sample Blood Donors
  for (const donor of SAMPLE_DONORS) {
    const exists = await User.findOne({ phone: donor.phone });
    if (!exists) {
      const passwordHash = await bcrypt.hash('donor123', 10);
      const createdDonor = await User.create({
        phone: donor.phone,
        name: donor.name,
        age: donor.age,
        gender: donor.gender,
        bloodGroup: donor.bloodGroup,
        passwordHash,
        guardian: donor.guardian,
        location: donor.location,
        donorOptIn: true,
        sessionCount: 1,
        lastLogin: new Date()
      });
      await HealthProfile.findOneAndUpdate(
        { user: createdDonor._id },
        {
          user: createdDonor._id,
          conditions: [],
          emergencies: [],
          medications: [],
          allergies: '',
          riskLevel: 'LOW',
          updatedAt: new Date()
        },
        { upsert: true, new: true }
      );
    }
  }
}

if (require.main === module) {
  (async () => {
    await connectDB();
    await ensureSeeded();
    console.log('[Seed] Complete.');
    process.exit(0);
  })();
}

module.exports = { ensureSeeded };
