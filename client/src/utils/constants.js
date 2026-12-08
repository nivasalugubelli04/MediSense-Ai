export const TOKEN_KEY = 'ms_jwt_token_v3';

export const CONDITIONS = [
  { id: 'heart', l: '❤️ Heart Disease', r: 'HIGH' },
  { id: 'diabetes', l: '💉 Diabetes', r: 'HIGH' },
  { id: 'bp', l: '🩺 Hypertension', r: 'HIGH' },
  { id: 'asthma', l: '🌬️ Asthma', r: 'MEDIUM' },
  { id: 'kidney', l: '🫘 Kidney Disease', r: 'HIGH' },
  { id: 'stroke', l: '🧠 Stroke History', r: 'HIGH' },
  { id: 'copd', l: '💨 COPD', r: 'HIGH' },
  { id: 'thyroid', l: '⚗️ Thyroid', r: 'MEDIUM' },
  { id: 'cancer', l: '🔬 Cancer', r: 'HIGH' },
  { id: 'epilepsy', l: '⚡ Epilepsy', r: 'MEDIUM' },
  { id: 'anemia', l: '🩸 Anemia', r: 'LOW' }
];

export const EMERGENCIES = [
  { id: 'mi', l: '🚨 Heart Attack' },
  { id: 'stroke_e', l: '🧠 Stroke' },
  { id: 'seizure', l: '⚡ Seizure' },
  { id: 'surgery', l: '🔪 Major Surgery' },
  { id: 'icu', l: '🏥 ICU Admission' },
  { id: 'accident', l: '🚗 Accident' }
];

export const BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const LANGUAGES = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'hi-IN', label: 'हिन्दी (Hindi)' },
  { code: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'ml-IN', label: 'മലയാളം (Malayalam)' },
  { code: 'kn-IN', label: 'ಕನ್ನಡ (Kannada)' }
];

export const HOSPITALS_FALLBACK = [
  { name: 'Apollo Hospitals', area: 'Greams Road Thousand Lights', phone: '04428293333', lat: 13.0627, lng: 80.2530 },
  { name: 'MIOT International', area: 'Manapakkam', phone: '04422492288', lat: 13.0090, lng: 80.1831 },
  { name: 'Fortis Malar Hospital', area: 'Gandhi Nagar Adyar', phone: '04424547777', lat: 13.0006, lng: 80.2571 },
  { name: 'Kauvery Hospital', area: 'Alwarpet', phone: '04428595454', lat: 13.0335, lng: 80.2534 },
  { name: 'Sri Ramachandra Hospital', area: 'Porur', phone: '04445928657', lat: 13.0340, lng: 80.1617 },
  { name: 'Govt General Hospital', area: 'Park Town', phone: '04425305000', lat: 13.0803, lng: 80.2786 },
  { name: 'Vijaya Hospital', area: 'Vadapalani', phone: '04424807777', lat: 13.0524, lng: 80.2103 },
  { name: 'MGM Healthcare', area: 'Nelson Manickam Road', phone: '04467778000', lat: 13.0731, lng: 80.2247 },
  { name: 'Cloudnine Hospital', area: 'T Nagar', phone: '18004254647', lat: 13.0418, lng: 80.2341 },
  { name: 'SRM Global Hospital', area: 'Potheri', phone: '04422251234', lat: 13.0067, lng: 80.2206 }
];

export function calculateRiskClient({ conditions = [], emergencies = [], age = 0 }) {
  if (conditions.length === 0 && emergencies.length === 0) return 'LOW';
  const highConds = CONDITIONS.filter(c => c.r === 'HIGH' && conditions.includes(c.id));
  if (highConds.length > 0 || emergencies.length > 0 || Number(age) > 65) return 'HIGH';
  const medConds = CONDITIONS.filter(c => c.r === 'MEDIUM' && conditions.includes(c.id));
  if (medConds.length > 0 || Number(age) > 50) return 'MEDIUM';
  return 'LOW';
}

export function isValidIndianPhone(n) {
  return /^[6-9]\d{9}$/.test(String(n || '').replace(/\s/g, ''));
}
