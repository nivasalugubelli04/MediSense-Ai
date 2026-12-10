import { HOSPITALS_FALLBACK, calculateRiskClient, TOKEN_KEY } from './constants';
import { haversine } from './geo';
import { runClientClinicalAgent, DISEASE_DATASET, SYMPTOM_SYNONYMS } from './medicalDatasets';

const LS_USERS = 'ms_fb_users_v1';
const LS_PROFILES = 'ms_fb_profiles_v1';
const LS_CHATS = 'ms_fb_chats_v1';
const LS_SESSIONS = 'ms_fb_sessions_v1';
const LS_BLOOD = 'ms_fb_blood_v1';

const SAMPLE_DONORS = [
  { donorId: 'd1', name: 'Ravi S.', bloodGroup: 'B+', dist: 1.2, status: 'pending' },
  { donorId: 'd2', name: 'Meena K.', bloodGroup: 'B+', dist: 2.6, status: 'pending' },
  { donorId: 'd3', name: 'Suresh P.', bloodGroup: 'B+', dist: 3.8, status: 'pending' },
  { donorId: 'd4', name: 'Kavitha R.', bloodGroup: 'A+', dist: 1.9, status: 'pending' },
  { donorId: 'd5', name: 'Arun M.', bloodGroup: 'O+', dist: 0.8, status: 'pending' },
  { donorId: 'd6', name: 'Preethi L.', bloodGroup: 'AB+', dist: 4.2, status: 'pending' },
  { donorId: 'd7', name: 'Dinesh T.', bloodGroup: 'A-', dist: 5.1, status: 'pending' },
  { donorId: 'd8', name: 'Sangeetha V.', bloodGroup: 'B-', dist: 2.3, status: 'pending' }
];

const BLOOD_COMPAT = {
  'O-': ['O-'], 'O+': ['O+', 'O-'],
  'A-': ['A-', 'O-'], 'A+': ['A+', 'A-', 'O+', 'O-'],
  'B-': ['B-', 'O-'], 'B+': ['B+', 'B-', 'O+', 'O-'],
  'AB-': ['AB-', 'A-', 'B-', 'O-'], 'AB+': ['AB+', 'AB-', 'A+', 'A-', 'B+', 'B-', 'O+', 'O-']
};

function readMap(key) {
  try { return JSON.parse(localStorage.getItem(key) || '{}'); } catch { return {}; }
}
function writeMap(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function getCurrentPhoneFromToken() {
  const tok = localStorage.getItem(TOKEN_KEY) || '';
  if (tok.startsWith('local:')) return tok.slice(6);
  return '9876543210';
}

export async function handleOfflineApi(url, options = {}) {
  const path = url.split('?')[0];
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const users = readMap(LS_USERS);
  const profiles = readMap(LS_PROFILES);

  if (path === '/api/auth/quick-start' && method === 'POST') {
    const phone = String(body.phone || '').trim();
    const existing = users[phone];
    const user = {
      id: phone,
      phone,
      name: String(body.name || 'Guest').trim(),
      age: Number(body.age || 30),
      gender: body.gender || '',
      bloodGroup: body.bloodGroup || 'O+',
      guardian: body.guardian || { name: 'Guardian', phone },
      location: { lat: 13.0827, lng: 80.2707 },
      donorOptIn: true,
      sessionCount: (existing?.sessionCount || 0) + 1,
      lastLogin: new Date().toISOString()
    };
    users[phone] = user;
    writeMap(LS_USERS, users);
    return { token: `local:${phone}`, user, profile: profiles[phone] || null };
  }

  if (path === '/api/auth/demo' && method === 'POST') {
    const phone = '9876543210';
    const user = {
      id: phone,
      phone,
      name: 'Arjun Kumar',
      age: 45,
      gender: 'Male',
      bloodGroup: 'B+',
      guardian: { name: 'Priya Kumar (Wife)', phone: '9876543211' },
      location: { lat: 13.0827, lng: 80.2707 },
      donorOptIn: true,
      sessionCount: 5,
      lastLogin: new Date().toISOString()
    };
    const profile = {
      conditions: ['heart', 'bp', 'diabetes'],
      emergencies: ['mi'],
      medications: ['Aspirin 75mg', 'Atenolol 50mg', 'Metformin 500mg'],
      allergies: 'Ibuprofen',
      riskLevel: 'HIGH',
      updatedAt: new Date().toISOString()
    };
    users[phone] = user;
    profiles[phone] = profile;
    writeMap(LS_USERS, users);
    writeMap(LS_PROFILES, profiles);
    return { token: `local:${phone}`, user, profile };
  }

  const phone = getCurrentPhoneFromToken();
  const user = users[phone];
  const profile = profiles[phone] || null;

  if (path === '/api/auth/me') {
    if (!user) throw new Error('Not signed in');
    return { user, profile };
  }

  if (path === '/api/profile') {
    if (method === 'GET') return { profile };
    const nextProf = {
      conditions: body.conditions || [],
      emergencies: body.emergencies || [],
      medications: body.medications || [],
      allergies: body.allergies || '',
      riskLevel: calculateRiskClient({ conditions: body.conditions || [], emergencies: body.emergencies || [], age: user?.age || 0 }),
      updatedAt: new Date().toISOString()
    };
    profiles[phone] = nextProf;
    writeMap(LS_PROFILES, profiles);
    return { profile: nextProf };
  }

  if (path === '/api/hospitals') {
    const lat = 13.0827;
    const lng = 80.2707;
    const ranked = HOSPITALS_FALLBACK.map(h => ({ ...h, dist: Number(haversine(lat, lng, h.lat, h.lng).toFixed(2)) }))
      .sort((a, b) => a.dist - b.dist);
    return { hospitals: ranked };
  }

  if (path === '/api/sos' && method === 'POST') {
    const lat = Number(body.lat || 13.0827);
    const lng = Number(body.lng || 80.2707);
    const ranked = HOSPITALS_FALLBACK.map(h => ({ ...h, dist: Number(haversine(lat, lng, h.lat, h.lng).toFixed(2)) }))
      .sort((a, b) => a.dist - b.dist);
    const hospital = body.hospital || ranked[0];
    return {
      hospital,
      hospitals: ranked,
      guardianAlert: { sent: true, mode: 'local-alert' },
      medicalAlert: {
        name: user?.name || 'Patient',
        age: user?.age || '',
        bloodGroup: user?.bloodGroup || '',
        conditions: (profile?.conditions || []).join(', '),
        emergencies: (profile?.emergencies || []).join(', '),
        medications: (profile?.medications || []).join(', '),
        allergies: profile?.allergies || '',
        riskLevel: profile?.riskLevel || 'LOW'
      }
    };
  }

  if (path === '/api/chat/history') {
    const chats = readMap(LS_CHATS);
    if (method === 'DELETE') {
      chats[phone] = [];
      writeMap(LS_CHATS, chats);
      return { ok: true };
    }
    return { messages: chats[phone] || [] };
  }

  if (path === '/api/sessions') {
    const sessions = readMap(LS_SESSIONS);
    return { sessions: sessions[phone] || [] };
  }

  if (path === '/api/ml/metrics' || path === '/api/knowledge/stats') {
    return {
      rag: { totalChunks: 37, uniqueSources: ['WHO', 'CDC', 'MedlinePlus (NIH)', 'NIDDK', 'openFDA'] },
      llm: { configured: false, provider: 'openai', model: 'gpt-4o-mini', missingReason: 'Backend server unavailable — offline fallback mode active.' },
      db: { connected: false, mode: 'offline-localStorage', dbName: 'medisense' },
      externalApis: ['MedlinePlus (NIH/NLM)', 'openFDA Drug Labels', 'RxNorm (NIH/NLM)', 'PubMed E-utilities (NCBI)'],
      datasets: { diseasesCount: DISEASE_DATASET.length, symptomSynonymsCount: Object.keys(SYMPTOM_SYNONYMS).length }
    };
  }

  if (path === '/api/conversations' && method === 'GET') {
    const chats = readMap(LS_CHATS);
    const hist = chats[phone] || [];
    if (!hist.length) return { conversations: [] };
    return {
      conversations: [{ _id: 'local_conv_1', title: hist[0]?.content?.slice(0, 60) || 'Health Consultation', messageCount: hist.length, lastMessageAt: hist[hist.length - 1]?.createdAt || new Date().toISOString() }]
    };
  }

  if (path === '/api/conversations' && method === 'POST') {
    const chats = readMap(LS_CHATS);
    chats[phone] = [];
    writeMap(LS_CHATS, chats);
    return {
      conversation: { _id: 'local_conv_' + Date.now(), title: body.title || 'New Health Consultation', messageCount: 0, lastMessageAt: new Date().toISOString() }
    };
  }

  if (/^\/api\/conversations\/[^/]+\/messages$/.test(path) && method === 'GET') {
    const chats = readMap(LS_CHATS);
    return { conversation: { _id: path.split('/')[3], title: 'Health Consultation' }, messages: chats[phone] || [] };
  }

  if (path === '/api/chat' && method === 'POST') {
    const chats = readMap(LS_CHATS);
    const sessions = readMap(LS_SESSIONS);
    const hist = chats[phone] || [];
    const agentOut = runClientClinicalAgent({
      text: body.text,
      imageBase64: body.imageBase64,
      imageMetrics: body.imageMetrics,
      user,
      profile,
      history: hist,
      language: body.language || 'en-IN'
    });

    const nextHist = [
      ...hist,
      { _id: Date.now() + 'u', role: 'user', content: body.text || '[Symptom image attached]', imageDataUrl: body.imageBase64 ? `data:${body.mimeType || 'image/jpeg'};base64,${body.imageBase64}` : null, createdAt: new Date().toISOString() },
      { _id: Date.now() + 'a', role: 'assistant', content: agentOut.reply, mlPrediction: agentOut.mlPrediction, createdAt: new Date().toISOString() }
    ].slice(-30);
    chats[phone] = nextHist;
    writeMap(LS_CHATS, chats);

    const nextSess = [{ _id: Date.now() + 's', summary: (body.text || 'Image analysis').slice(0, 60), risk: agentOut.risk, ts: new Date().toISOString() }, ...(sessions[phone] || [])].slice(0, 20);
    sessions[phone] = nextSess;
    writeMap(LS_SESSIONS, sessions);

    return { ...agentOut, sessions: nextSess };
  }

  if (path === '/api/blood/donors') {
    const bg = user?.bloodGroup || 'B+';
    const exact = SAMPLE_DONORS.filter(d => d.bloodGroup === bg);
    const compat = BLOOD_COMPAT[bg] || [bg];
    const donors = exact.length ? exact : SAMPLE_DONORS.filter(d => compat.includes(d.bloodGroup));
    const blood = readMap(LS_BLOOD);
    return {
      bloodGroup: bg,
      expandedCompatibility: exact.length === 0,
      donors,
      activeRequest: blood[phone] || null,
      communityRequests: []
    };
  }

  if (path === '/api/blood/request' && method === 'POST') {
    const bg = body.bloodGroup || user?.bloodGroup || 'B+';
    const exact = SAMPLE_DONORS.filter(d => d.bloodGroup === bg);
    const compat = BLOOD_COMPAT[bg] || [bg];
    const donors = (exact.length ? exact : SAMPLE_DONORS.filter(d => compat.includes(d.bloodGroup))).map(d => ({ ...d, status: 'pending' }));
    const reqObj = { id: 'req_' + Date.now(), requesterId: phone, requesterName: user?.name || 'Patient', bloodGroup: bg, hospital: body.hospital || 'Apollo Hospitals', responses: donors };
    const blood = readMap(LS_BLOOD);
    blood[phone] = reqObj;
    writeMap(LS_BLOOD, blood);
    return { request: reqObj, expandedCompatibility: exact.length === 0 };
  }

  if (path === '/api/blood/cancel' && method === 'POST') {
    const blood = readMap(LS_BLOOD);
    delete blood[phone];
    writeMap(LS_BLOOD, blood);
    return { ok: true };
  }

  if (path === '/api/blood/respond' && method === 'POST') {
    const blood = readMap(LS_BLOOD);
    const reqObj = blood[phone];
    if (!reqObj) return { status: 'coming', request: null };
    const idx = reqObj.responses.findIndex(r => r.donorId === body.donorId);
    let nextStatus = body.action === 'remove' || body.action === 'decline' ? 'stopped' : 'coming';
    if (idx >= 0) {
      reqObj.responses[idx].status = nextStatus;
      if (nextStatus === 'coming') {
        reqObj.responses.forEach((r, i) => {
          if (i !== idx && r.status === 'pending') r.status = 'stopped';
        });
      }
    }
    blood[phone] = reqObj;
    writeMap(LS_BLOOD, blood);
    return { request: reqObj, status: nextStatus };
  }

  throw new Error('Offline fallback could not handle ' + path);
}
