// Browser-side Medical Reference Fallback (used only when backend /api is unreachable)
// Follows Master Prompt safety rules: no fake disease probability percentages, includes source citations & 112/108 emergency triggers.

export const SYMPTOM_SYNONYMS = {
  simtomeus: 'symptoms', symtoms: 'symptoms', simptoms: 'symptoms',
  'chest tightness': 'chest pain pressure tightness',
  'shortness of breath': 'breathlessness difficulty breathing',
  'loose motion': 'diarrhea watery stool',
  'low sugar': 'hypoglycemia blood sugar',
  'burning pee': 'burning urination',
  'giddiness': 'dizziness vertigo',
  'high bp': 'hypertension blood pressure',
  'காய்ச்சல்': 'fever', 'நெஞ்சு': 'chest pain', 'மூச்சு': 'breathing', 'தலைவலி': 'headache',
  'बुखार': 'fever', 'सीने': 'chest pain', 'सांस': 'breathing', 'चक्कर': 'dizzy'
};

export const DISEASE_DATASET = [
  {
    id: 'acs_mi', name: 'Possible Cardiac Emergency / Angina', category: 'cardiac_emergency',
    specialty: 'Cardiology / Emergency', hospital: 'Apollo Hospitals (Greams Road)', baseUrgency: 'CRITICAL',
    primary: ['chest pain', 'chest', 'tightness', 'pressure', 'squeezing', 'left arm', 'jaw pain', 'angina'],
    secondary: ['sweating', 'breathlessness', 'difficulty breathing', 'nausea', 'palpitations'],
    summary: 'Chest discomfort or radiating arm/jaw pain can be a sign of an acute heart event.',
    tips: ['Stop all exertion immediately and sit calmly', 'Do not drive yourself', 'Call 112 / 108 or tap MediSense SOS immediately'],
    tests: ['12-Lead ECG', 'Troponin-I', 'Chest X-Ray'],
    source: 'World Health Organization (WHO)', url: 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)', publishedDate: '2025-06-01'
  },
  {
    id: 'stroke_tia', name: 'Possible Stroke / TIA Signs', category: 'stroke_emergency',
    specialty: 'Neurology / Stroke Unit', hospital: 'Apollo Hospitals Stroke Unit', baseUrgency: 'CRITICAL',
    primary: ['face drooping', 'arm weakness', 'slurred speech', 'numbness', 'one side', 'cannot speak'],
    secondary: ['confusion', 'loss of balance', 'vision blurred', 'worst headache'],
    summary: 'Sudden facial drooping, limb weakness, or slurred speech are FAST stroke emergency signs.',
    tips: ['Note the exact time symptoms started', 'Do not give food, water, or oral pills', 'Call 112 / 108 or tap SOS immediately'],
    tests: ['Stat CT Brain', 'MRI Stroke Protocol'],
    source: 'CDC Stroke Information', url: 'https://www.cdc.gov/stroke/signs-symptoms/index.html', publishedDate: '2025-05-01'
  },
  {
    id: 'migraine_headache', name: 'Headache, Migraine or Vestibular Evaluation', category: 'hypertensive_headache',
    specialty: 'Neurology / ENT', hospital: 'Kauvery Hospital', baseUrgency: 'MEDIUM',
    primary: ['headache', 'migraine', 'throbbing headache', 'dizziness', 'vertigo'],
    secondary: ['nausea', 'sensitivity to light', 'neck tension', 'blurred vision'],
    summary: 'Headaches with dizziness can result from tension/migraine, dehydration, inner-ear issues, or BP fluctuations.',
    tips: ['Rest in a quiet, dimly lit room and hydrate with water', 'Check blood pressure if possible', 'Seek urgent care if sudden thunderclap pain, fever/stiff neck, or weakness occurs'],
    tests: ['Blood Pressure Check', 'Neurological Exam'],
    source: 'MedlinePlus / NIH', url: 'https://medlineplus.gov/headache.html', publishedDate: '2025-04-01'
  },
  {
    id: 'dengue_fever', name: 'Febrile Illness / Suspected Dengue Evaluation', category: 'febrile_illness',
    specialty: 'Infectious Disease', hospital: 'Apollo Hospitals or Govt General Hospital', baseUrgency: 'HIGH',
    primary: ['dengue', 'high fever', 'pain behind eyes', 'joint pain', 'fever'],
    secondary: ['body aches', 'headache', 'rash', 'chills', 'vomiting'],
    summary: 'High fever with retro-orbital eye pain, severe aches, or rash warrants Dengue NS1 & CBC evaluation.',
    tips: ['Hydrate well with ORS and water', 'Avoid aspirin, ibuprofen, and NSAIDs due to bleeding risk', 'Seek urgent ER care for severe belly pain, repeated vomiting, or bleeding'],
    tests: ['Dengue NS1 / IgM', 'CBC (Platelets)'],
    source: 'CDC Dengue Guidance', url: 'https://www.cdc.gov/dengue/symptoms/index.html', publishedDate: '2025-07-01'
  },
  {
    id: 'asthma_attack', name: 'Asthma / Airway Evaluation', category: 'respiratory_distress',
    specialty: 'Pulmonology', hospital: 'Apollo Hospitals or Fortis Malar', baseUrgency: 'HIGH',
    primary: ['wheezing', 'asthma', 'inhaler not helping', 'difficulty breathing'],
    secondary: ['shortness of breath', 'cough', 'chest tightness'],
    summary: 'Wheezing and airway tightness indicate possible bronchospasm; failing inhalers require emergency care.',
    tips: ['Sit upright (never lie flat) and follow your prescribed asthma action plan', 'Avoid smoke or dust triggers', 'Call 112 / 108 if struggling to breathe or speak'],
    tests: ['Peak Flow (PEFR)', 'Pulse Oximetry (SpO2)'],
    source: 'CDC / NHLBI', url: 'https://www.cdc.gov/asthma/faqs.htm', publishedDate: '2025-04-01'
  },
  {
    id: 'gastroenteritis', name: 'Gastroenteritis / Abdominal Evaluation', category: 'acute_abdomen',
    specialty: 'Gastroenterology', hospital: 'Kauvery Hospital', baseUrgency: 'MEDIUM',
    primary: ['diarrhea', 'loose motion', 'vomiting', 'nausea', 'stomach pain'],
    secondary: ['abdominal pain', 'dehydration', 'acidity', 'heartburn'],
    summary: 'Watery diarrhea, nausea, and stomach cramps often indicate acute gastroenteritis or gastritis.',
    tips: ['Sip small frequent amounts of WHO ORS', 'Seek urgent care for severe lower-right belly pain, blood in stool, or inability to keep fluids down'],
    tests: ['Stool Routine', 'Electrolytes'],
    source: 'MedlinePlus / NIDDK', url: 'https://medlineplus.gov/abdominalpain.html', publishedDate: '2025-04-01'
  },
  {
    id: 'uti_stone', name: 'Urinary Tract Infection (UTI) / Renal Evaluation', category: 'urinary_infection',
    specialty: 'Urology', hospital: 'Kauvery Hospital', baseUrgency: 'MEDIUM',
    primary: ['burning urination', 'uti', 'flank pain', 'kidney stone'],
    secondary: ['frequent urination', 'cloudy urine', 'pelvic pain', 'fever'],
    summary: 'Burning urination suggests bladder infection; fever or flank pain warrants prompt evaluation.',
    tips: ['Drink clean water and arrange urinalysis before starting prescribed antibiotics', 'Seek urgent care for high fever or severe flank pain'],
    tests: ['Urinalysis & Culture'],
    source: 'NIDDK / NIH', url: 'https://www.niddk.nih.gov/health-information/urologic-diseases/bladder-infection-uti-in-adults', publishedDate: '2025-02-01'
  }
];

export function normalizeClinicalText(text = '') {
  let out = String(text || '').toLowerCase();
  for (const [k, v] of Object.entries(SYMPTOM_SYNONYMS)) {
    if (out.includes(k)) out += ' ' + v;
  }
  return out;
}

export function runClientClinicalAgent({ text, imageBase64, user, profile, history = [] }) {
  const raw = String(text || '').trim();
  const prior = [];
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].role === 'assistant' && history[i].content.includes('---TRIAD START---')) break;
    if (history[i].role === 'user') prior.unshift(history[i].content);
  }
  const combined = [...prior, raw].filter(Boolean).join(' ');
  const norm = normalizeClinicalText(combined);
  const normCurrent = normalizeClinicalText(raw);

  const emergencyHit =
    /\b(chest pain|chest pressure|chest tightness|heart attack|cannot breathe|can't breathe|face drooping|arm weakness|slurred speech|anaphylaxis|throat closing|severe bleeding|unconscious)\b/.test(normCurrent) ||
    (profile?.emergencies?.includes('mi') && /\b(chest|breath|left arm|jaw)\b/.test(normCurrent));

  if (emergencyHit) {
    const reply = `---TRIAD START---\n🔴 RISK LEVEL: HIGH\nEMERGENCY WARNING — Potential life-threatening symptoms detected. Prioritize emergency care immediately.\n\n💡 HEALTH TIPS:\n• Stop physical exertion and sit calmly (do not drive yourself)\n• Call India Emergency 112 or Ambulance 108 immediately\n• Tap MediSense SOS below to contact the nearest hospital and alert your guardian\n\n⚡ URGENCY: CRITICAL — Call 112 / 108 or use MediSense SOS now. Emergency services have NOT been contacted yet unless you tap SOS or dial 112/108.\n---TRIAD END---\n⚠️ Emergency educational guidance only — seek immediate professional emergency care.`;
    return {
      reply,
      engine: 'offline-emergency-agent',
      agentName: 'Emergency Detection Agent',
      emergencyDetected: true,
      risk: 'HIGH',
      citations: [{ title: 'Emergency Warning Guidance', source: 'WHO / CDC', url: 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)', publishedDate: '2025' }],
      mlPrediction: { agentName: 'Emergency Detection Agent', emergencyDetected: true, emergencyNumbers: ['112', '108'], citations: [] }
    };
  }

  const matched = DISEASE_DATASET.filter(d => [...d.primary, ...d.secondary].some(s => norm.includes(s))).slice(0, 3);
  const citations = matched.map(m => ({ title: m.name, source: m.source, url: m.url, publishedDate: m.publishedDate }));

  const isMedQuery = /\b(medicine|drug|tablet|metformin|ibuprofen|paracetamol|acetaminophen|aspirin|amoxicillin|dosage|side effect)\b/i.test(raw);
  if (isMedQuery) {
    const reply = `💊 **Medicine Safety Information (Offline Reference Mode)**\n\nTo fetch live official FDA Drug Labels (openFDA) and RxNorm interactions, connect to the MediSense backend server.\n\n🛡️ **Medication Safety Notice:** I cannot prescribe medicines, recommend dosages, or advise starting or stopping prescription drugs. Always consult a qualified physician or pharmacist before making medication changes.`;
    return {
      reply,
      engine: 'offline-medicine-reference',
      agentName: 'Medicine Information Agent',
      emergencyDetected: false,
      risk: 'LOW',
      citations: [{ title: 'MedlinePlus Drug Information', source: 'NIH / NLM', url: 'https://medlineplus.gov/druginformation.html', publishedDate: '2025' }],
      mlPrediction: { agentName: 'Medicine Information Agent', citations: [] }
    };
  }

  const hasDurationOrSeverity = /\b(\d+\s*(?:day|days|hour|hours)|1-3|4-6|7-10|mild|moderate|severe|two days|yesterday)\b/i.test(norm);
  const hasLocation = /\b(forehead|temple|one side|lower right|chest|flank|stomach)\b/i.test(norm);

  let reply = '';
  if (!imageBase64 && prior.length <= 1 && (!hasDurationOrSeverity || (!hasLocation && /\bheadache\b/.test(norm)))) {
    if (/\bheadache\b/.test(norm) && /\bdizzy|dizziness\b/.test(norm)) {
      reply = `Thank you for explaining. Headache and dizziness can have several possible causes (such as dehydration, tension/migraine, inner-ear issues, blood pressure changes, or low blood sugar). Could you share where the headache occurs, how severe it is, and whether you have fever, vision changes, or nausea?`;
    } else if (/\bheadache\b/.test(norm)) {
      reply = `I can help you understand possible causes. Could you describe where the headache occurs and whether you have any other symptoms such as dizziness, nausea, fever, or blurred vision?`;
    } else {
      reply = `To understand your symptoms better, could you share how long they have lasted, how severe they feel (mild/moderate/severe), and any other associated symptoms?`;
    }
  } else {
    const d = matched[0];
    const rk = d?.baseUrgency === 'HIGH' || profile?.riskLevel === 'HIGH' ? 'HIGH' : d ? 'MEDIUM' : 'LOW';
    reply = `---TRIAD START---\n${rk === 'HIGH' ? '🔴' : rk === 'MEDIUM' ? '🟠' : '🟢'} RISK LEVEL: ${rk}\n${d ? d.summary : 'Reported symptoms can have multiple common non-urgent or underlying causes.'}\n• Common possible explanations (not a diagnosis): ${matched.length ? matched.map(m => m.name).join('; ') : 'viral illness, dehydration, or tension'}\n• Requires medical evaluation if persistent, worsening, or accompanied by fever/warning signs\n\n💡 HEALTH TIPS:\n${(d?.tips || ['Rest and stay hydrated', 'Monitor symptoms carefully', 'Consult a doctor for evaluation']).map(t => `• ${t}`).join('\n')}\n\n⚡ URGENCY: ${rk} — Consult a qualified doctor for medical evaluation; use 112 / 108 or MediSense SOS if severe red flags appear.\n---TRIAD END---\n⚠️ Educational health information only — always consult a qualified doctor.`;
  }

  return {
    reply,
    engine: 'offline-rag-reference',
    agentName: 'Symptom Analysis Agent',
    emergencyDetected: false,
    risk: reply.includes('HIGH') ? 'HIGH' : reply.includes('MEDIUM') ? 'MEDIUM' : 'LOW',
    citations,
    differentialMatches: matched.map(m => ({ id: m.id, name: m.name, specialty: m.specialty, recommendedTests: m.tests })),
    safetyAlerts: profile?.allergies ? [`Recorded patient allergy: ${profile.allergies}`] : [],
    mlPrediction: { agentName: 'Symptom Analysis Agent', citations, differentialMatches: matched.map(m => ({ id: m.id, name: m.name, specialty: m.specialty })) }
  };
}
