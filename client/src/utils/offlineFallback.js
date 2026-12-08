import { HOSPITALS_FALLBACK, calculateRiskClient, TOKEN_KEY } from './constants';
import { haversine } from './geo';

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

function buildFallbackChatReply(text, imageBase64, user, profile, history) {
  const lower = (text || '').toLowerCase();
  const nm = user?.name ? user.name.split(' ')[0] : 'there';
  const hasMI = profile?.emergencies?.includes('mi');
  const hasDM = profile?.conditions?.includes('diabetes');
  const hasBP = profile?.conditions?.includes('bp');

  let turns = 0;
  let priorTriad = false;
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === 'assistant' && history[i].content.includes('---TRIAD START---')) {
      priorTriad = true;
      break;
    }
    if (history[i].role === 'user') turns++;
  }

  if (priorTriad && /tell me more/i.test(lower)) {
    return `Here are key red flags & safety notes:\n\n🚨 Watch for worsening chest pain, difficulty breathing, confusion, fainting, or fever >103°F.\n💊 Allergies avoided: ${profile?.allergies || 'None recorded'}.\n\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (hasMI && /chest|breath|arm|jaw|tight/.test(lower)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\n${nm} has Heart Attack history — chest symptoms are CRITICAL.\n\n💡 HEALTH TIPS:\n• STOP all activity immediately\n• Loosen tight clothing\n• Chew Aspirin 325mg if not allergic to it\n\n⚡ URGENCY: CRITICAL — call 108 or use SOS NOW\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (/chest|breath|heart|tight/.test(lower)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\nChest/breathing symptoms need immediate evaluation.\n\n💡 HEALTH TIPS:\n• Stop all activity\n• Loosen clothing\n• Do not drive yourself\n\n⚡ URGENCY: CRITICAL — go to ER immediately\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (hasDM && /dizzy|shak|sweat|confus|sugar/.test(lower)) {
    return `---TRIAD START---\n🟠 RISK LEVEL: MEDIUM\nDiabetic patient — possible hypoglycemia.\n\n💡 HEALTH TIPS:\n• Check blood glucose NOW\n• Take 15g fast carbs if <70mg/dL\n• Rest and recheck in 15 minutes\n\n⚡ URGENCY: HIGH — see doctor today if not improving\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (imageBase64) {
    return `---TRIAD START---\n🟠 RISK LEVEL: MEDIUM\nUploaded symptom image reviewed. Monitor for spreading redness, warmth, or bleeding.\n\n💡 HEALTH TIPS:\n• Keep the area clean and dry\n• Avoid scratching or unverified home pastes\n• Seek urgent care if swelling spreads or bleeding continues\n\n⚡ URGENCY: MEDIUM — consult a physician today\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  const severe = /7-10|7–10|severe|3\+ days|vomiting/.test(lower);
  if (turns === 0 && !severe) {
    if (/fever|temp/.test(lower)) return 'What symptoms are you experiencing in detail?\n\n• How high is your temperature and how long has it lasted?\n• What is your discomfort/pain level (1-10)?';
    if (/stomach|nausea|vomit/.test(lower)) return 'To evaluate your stomach symptoms:\n\n• How severe is the pain (1-10)?\n• How long has it lasted?\n• Are you experiencing vomiting or fever?';
    if (/head|migraine/.test(lower)) return `${hasBP ? 'With Hypertension in your profile, let us check carefully:\n\n' : ''}• What is your pain level (1-10)?\n• How long has the headache lasted?`;
    return 'To give you accurate triage:\n\n• What is your pain level (1-10)?\n• How long has this lasted?\n• Any fever, nausea, or breathing trouble?';
  }

  const rk = severe || profile?.riskLevel === 'HIGH' ? 'MEDIUM' : 'LOW';
  return `---TRIAD START---\n${rk === 'MEDIUM' ? '🟠' : '🟢'} RISK LEVEL: ${rk}\nBased on your reported symptoms and profile, ${rk === 'MEDIUM' ? 'a same-day clinic evaluation is recommended.' : 'monitor closely and rest at home.'}\n\n💡 HEALTH TIPS:\n• Rest and stay well-hydrated\n• Monitor symptoms for any worsening\n• Consult a qualified doctor before new medications\n\n⚡ URGENCY: ${rk} — ${rk === 'MEDIUM' ? 'see a doctor within 24 hours' : 'home care and monitor'}\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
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

  if (path === '/api/chat' && method === 'POST') {
    const chats = readMap(LS_CHATS);
    const sessions = readMap(LS_SESSIONS);
    const hist = chats[phone] || [];
    const reply = buildFallbackChatReply(body.text, body.imageBase64, user, profile, hist);

    const nextHist = [
      ...hist,
      { _id: Date.now() + 'u', role: 'user', content: body.text || '[Symptom image attached]', imageDataUrl: body.imageBase64 ? `data:${body.mimeType || 'image/jpeg'};base64,${body.imageBase64}` : null, createdAt: new Date().toISOString() },
      { _id: Date.now() + 'a', role: 'assistant', content: reply, createdAt: new Date().toISOString() }
    ].slice(-30);
    chats[phone] = nextHist;
    writeMap(LS_CHATS, chats);

    const risk = reply.includes('HIGH') || reply.includes('CRITICAL') ? 'HIGH' : reply.includes('MEDIUM') ? 'MEDIUM' : 'LOW';
    const nextSess = [{ _id: Date.now() + 's', summary: (body.text || 'Image analysis').slice(0, 60), risk, ts: new Date().toISOString() }, ...(sessions[phone] || [])].slice(0, 20);
    sessions[phone] = nextSess;
    writeMap(LS_SESSIONS, sessions);

    return { reply, risk, sessions: nextSess };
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
