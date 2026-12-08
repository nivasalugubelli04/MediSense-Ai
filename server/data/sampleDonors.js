// Demo user + 8 registered donors around Chennai centre (13.0827, 80.2707)
const DEMO_USER_DATA = {
  phone: '9876543210',
  name: 'Arjun Kumar',
  age: 45,
  gender: 'Male',
  bloodGroup: 'B+',
  guardian: { name: 'Priya Kumar (Wife)', phone: '9876543211' },
  location: { lat: 13.0827, lng: 80.2707 },
  donorOptIn: true,
  sessionCount: 5,
  profile: {
    conditions: ['heart', 'bp', 'diabetes'],
    emergencies: ['mi'],
    medications: ['Aspirin 75mg', 'Atenolol 50mg', 'Metformin 500mg'],
    allergies: 'Ibuprofen',
    riskLevel: 'HIGH'
  }
};

// Offsets around (13.0827, 80.2707) matching ~1.2km, 2.6km, 3.8km, 1.9km, 0.8km, 4.2km, 5.1km, 2.3km
const SAMPLE_DONORS = [
  {
    phone: '9841000001',
    name: 'Ravi S.',
    age: 29,
    gender: 'Male',
    bloodGroup: 'B+',
    guardian: { name: 'Lakshmi S.', phone: '9841000101' },
    location: { lat: 13.0935, lng: 80.2707 }, // ~1.2 km
    donorOptIn: true
  },
  {
    phone: '9841000002',
    name: 'Meena K.',
    age: 32,
    gender: 'Female',
    bloodGroup: 'B+',
    guardian: { name: 'Karthik K.', phone: '9841000102' },
    location: { lat: 13.1061, lng: 80.2707 }, // ~2.6 km
    donorOptIn: true
  },
  {
    phone: '9841000003',
    name: 'Suresh P.',
    age: 36,
    gender: 'Male',
    bloodGroup: 'B+',
    guardian: { name: 'Anitha P.', phone: '9841000103' },
    location: { lat: 13.1169, lng: 80.2707 }, // ~3.8 km
    donorOptIn: true
  },
  {
    phone: '9841000004',
    name: 'Kavitha R.',
    age: 27,
    gender: 'Female',
    bloodGroup: 'A+',
    guardian: { name: 'Ramesh R.', phone: '9841000104' },
    location: { lat: 13.0998, lng: 80.2707 }, // ~1.9 km
    donorOptIn: true
  },
  {
    phone: '9841000005',
    name: 'Arun M.',
    age: 31,
    gender: 'Male',
    bloodGroup: 'O+',
    guardian: { name: 'Deepa M.', phone: '9841000105' },
    location: { lat: 13.0899, lng: 80.2707 }, // ~0.8 km
    donorOptIn: true
  },
  {
    phone: '9841000006',
    name: 'Preethi L.',
    age: 25,
    gender: 'Female',
    bloodGroup: 'AB+',
    guardian: { name: 'Surya L.', phone: '9841000106' },
    location: { lat: 13.1205, lng: 80.2707 }, // ~4.2 km
    donorOptIn: true
  },
  {
    phone: '9841000007',
    name: 'Dinesh T.',
    age: 40,
    gender: 'Male',
    bloodGroup: 'A-',
    guardian: { name: 'Priya T.', phone: '9841000107' },
    location: { lat: 13.1286, lng: 80.2707 }, // ~5.1 km
    donorOptIn: true
  },
  {
    phone: '9841000008',
    name: 'Sangeetha V.',
    age: 34,
    gender: 'Female',
    bloodGroup: 'B-',
    guardian: { name: 'Vijay V.', phone: '9841000108' },
    location: { lat: 13.1034, lng: 80.2707 }, // ~2.3 km
    donorOptIn: true
  }
];

module.exports = { DEMO_USER_DATA, SAMPLE_DONORS };

