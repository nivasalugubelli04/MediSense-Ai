const { normalizeAndExpand } = require('../rag/vectorStore');
const { isMedicineIntent, extractMedicineQuery } = require('./medicineAgent');

const BODY_LOCATION_PATTERNS = [
  { key: 'central palm', regex: /\b(center of (?:my |the )?palm|middle of (?:my |the )?palm|central palm|center of (?:my |the )?hand|middle of (?:my |the )?hand|inside (?:my |the )?palm)\b/i },
  { key: 'palm', regex: /\b(palm|palmar)\b/i },
  { key: 'back of hand', regex: /\b(back of (?:my |the )?hand|dorsal hand)\b/i },
  { key: 'fingers', regex: /\b(finger|fingers|thumb|knuckle|knuckles)\b/i },
  { key: 'wrist', regex: /\b(wrist|wrists)\b/i },
  { key: 'hand', regex: /\b(hand|hands)\b/i },
  { key: 'forehead', regex: /\b(forehead)\b/i },
  { key: 'temples', regex: /\b(temple|temples)\b/i },
  { key: 'back of head', regex: /\b(back of (?:my |the )?head)\b/i },
  { key: 'head', regex: /\b(head|headache|migraine|scalp)\b/i },
  { key: 'lower right abdomen', regex: /\b(lower right (?:abdomen|belly|stomach|side))\b/i },
  { key: 'upper stomach', regex: /\b(upper stomach|upper abdomen|epigastric)\b/i },
  { key: 'stomach / abdomen', regex: /\b(stomach|abdomen|abdominal|belly|tummy)\b/i },
  { key: 'chest', regex: /\b(chest|rib|ribcage)\b/i },
  { key: 'throat', regex: /\b(throat)\b/i },
  { key: 'lower back', regex: /\b(lower back|lumbar)\b/i },
  { key: 'flank / side back', regex: /\b(flank|kidney area)\b/i },
  { key: 'back', regex: /\b(back pain|my back|upper back|spine)\b/i },
  { key: 'arm', regex: /\b(arm|forearm|elbow|shoulder)\b/i },
  { key: 'foot / ankle', regex: /\b(foot|feet|heel|toe|toes|sole|ankle)\b/i },
  { key: 'leg', regex: /\b(leg|thigh|calf|shin|knee)\b/i },
  { key: 'neck', regex: /\b(neck)\b/i },
  { key: 'eyes', regex: /\b(behind (?:my )?eyes|eye|eyes)\b/i }
];

const SYMPTOM_PATTERNS = [
  { label: 'pain', regex: /\b(pain|paining|painful|ache|aching|hurt|hurts|hurting|sore|soreness|discomfort|cramp|cramps|throbbing|pricking)\b/i },
  { label: 'tenderness when pressing', regex: /\b(press|pressing|touch|touching|tender|tenderness)\b/i },
  { label: 'wound or ulcer', regex: /\b(wound|cut|ulcer|blister|scrape|laceration|open sore)\b/i },
  { label: 'fever', regex: /\b(fever|fevr|high temp|temperature|body heat|chills|rigors)\b/i },
  { label: 'headache', regex: /\b(headache|headche|migraine|head ache)\b/i },
  { label: 'dizziness', regex: /\b(dizzy|dizziness|dizzines|vertigo|lightheaded|giddiness|spinning)\b/i },
  { label: 'body pain', regex: /\b(body pain|body ache|body aches|myalgia|muscle ache)\b/i },
  { label: 'weakness', regex: /\b(weakness|weak)\b/i },
  { label: 'difficulty speaking', regex: /\b(difficulty speaking|trouble speaking|slurred speech|cannot speak|can't speak|unable to speak)\b/i },
  { label: 'numbness or tingling', regex: /\b(numb|numbness|tingling|pins and needles)\b/i },
  { label: 'swelling', regex: /\b(swelling|swollen|puffy|lump)\b/i },
  { label: 'nausea or vomiting', regex: /\b(nausea|nauseous|vomit|vomiting|vomitting|throwing up)\b/i },
  { label: 'diarrhea', regex: /\b(diarrhea|diarhea|loose motion|loose stools|loosies|watery stool)\b/i },
  { label: 'acidity / reflux', regex: /\b(acidity|gastric|heartburn|acid reflux)\b/i },
  { label: 'shortness of breath', regex: /\b(shortness of breath|short of breath|breathless|difficulty breathing|brething|can't breathe|cannot breathe|wheezing)\b/i },
  { label: 'cough', regex: /\b(cough|coughing)\b/i },
  { label: 'burning urination', regex: /\b(burning urination|painful urination|burning pee|dysuria|frequent urination)\b/i },
  { label: 'rash or itching', regex: /\b(rash|hives|itch|itching)\b/i },
  { label: 'fatigue', regex: /\b(fatigue|tired|tiredness|exhausted)\b/i }
];

const FREQUENCY_PATTERNS = [
  'constant', 'continuous', 'all the time', 'intermittent', 'comes and goes',
  'on and off', 'every morning', 'every night', 'after eating', 'after meals', 'occasionally', 'frequent'
];
const TRIGGER_PATTERNS = [
  { label: 'pressing or touching the area', regex: /\b(when i press|when pressing|on pressing|when touched)\b/i },
  { label: 'gripping or hand movement', regex: /\b(gripping|squeezing|holding|lifting|typing|moving fingers|moving)\b/i },
  { label: 'eating or spicy food', regex: /\b(after eating|after food|spicy|meal|empty stomach)\b/i },
  { label: 'physical exertion or walking', regex: /\b(walking|climbing|standing|exertion|exercise)\b/i },
  { label: 'stress or lack of sleep', regex: /\b(stress|tension|lack of sleep|screen time)\b/i },
  { label: 'recent bump or strain', regex: /\b(fell|hit|bumped|twisted|strain|injured|injury)\b/i }
];
const RELIEVING_PATTERNS = [
  { label: 'rest', regex: /\b(better with rest|resting helps|after rest)\b/i },
  { label: 'cool or cold compress', regex: /\b(ice|cold pack|cool water|cold compress)\b/i },
  { label: 'hydration / water', regex: /\b(water|ors|hydration|fluids)\b/i },
  { label: 'lying down', regex: /\b(lying down|sitting down|dark room)\b/i }
];

const SUB_LOCATION_PATTERN = /\b(center|centre|middle|palm|palmar|back of (?:my |the )?hand|finger|fingers|thumb|knuckle|wrist|upper|lower|left|right|forehead|temples|behind eyes)\b/i;

function detectLaterality(text = '') {
  const lower = String(text || '').toLowerCase();
  const hasLeft = /\bleft\b/.test(lower);
  const hasRight = /\bright\b/.test(lower);
  if (hasLeft && hasRight) return 'both sides';
  if (hasLeft) return 'left';
  if (hasRight) return 'right';
  return null;
}

function isAffirmativeShortReply(text = '') {
  return /^(yes|yeah|yep|yup|correct|right|that's right|thats right|mostly|especially|it does|yes it is|yes especially|yea)([.,!\s]+.*)?$/i.test(String(text || '').trim());
}

function isNegativeShortReply(text = '') {
  return /^(no|nope|nah|not really|no it doesn't|no pain when pressing)([.,!\s]+.*)?$/i.test(String(text || '').trim());
}

function inferCentralPalmFromContext({ currentText, combinedText, priorAssistantText }) {
  const curLower = String(currentText || '').toLowerCase();
  const combLower = String(combinedText || '').toLowerCase();
  const prevLower = String(priorAssistantText || '').toLowerCase();

  const handContext = /\b(hand|palm|wrist|finger|fingers)\b/.test(combLower);
  const explicitPalm = /\b(palm|palmar)\b/.test(combLower);
  const saysCenter = /\b(center|centre|middle)\b/.test(curLower) || (handContext && /\b(in the center|center of (?:my |the )?hand|middle of (?:my |the )?hand|the center)\b/.test(combLower));
  const assistantProposedPalm = prevLower.includes('center of your palm');
  const confirmedPalmViaYes = assistantProposedPalm && !isNegativeShortReply(currentText) && (isAffirmativeShortReply(currentText) || /\b(press|pressing|hurts|pain|since|yesterday|day|days)\b/i.test(curLower));

  if (explicitPalm || confirmedPalmViaYes) {
    return {
      isCentralPalm: true,
      palmConfirmed: true,
      needsPalmConfirmation: false
    };
  }
  if (handContext && saysCenter) {
    return {
      isCentralPalm: true,
      palmConfirmed: false,
      needsPalmConfirmation: true
    };
  }
  return {
    isCentralPalm: false,
    palmConfirmed: false,
    needsPalmConfirmation: false
  };
}

function understandPatientMessage({ text, history = [], ctx }) {
  const currentText = String(text || '').trim();
  const priorUserText = (ctx?.activeUserUtterances || []).join(' ').trim();
  const priorAssistantText = (ctx?.priorAssistantQuestions || []).slice(-1)[0] || '';
  const combinedText = [priorUserText, currentText].filter(Boolean).join(' ').trim();
  const normCombined = normalizeAndExpand(combinedText);

  const palmInference = inferCentralPalmFromContext({
    currentText,
    combinedText,
    priorAssistantText
  });

  // Extract body locations strictly from actually spoken text (NEVER invent a side or organ)
  const detectedLocations = [];
  if (palmInference.isCentralPalm) {
    detectedLocations.push('central palm');
  }
  for (const bp of BODY_LOCATION_PATTERNS) {
    if (bp.regex.test(combinedText)) {
      if (bp.key === 'hand' && palmInference.isCentralPalm) continue;
      if (!detectedLocations.includes(bp.key)) detectedLocations.push(bp.key);
    }
  }

  const bodyLocation = detectedLocations[0] || (ctx?.extracted?.locations?.[0] || null);
  const laterality = detectLaterality(combinedText);
  const duration = ctx?.extracted?.duration || null;
  const severity = ctx?.extracted?.severity || null;

  // Check if user answered pressure tenderness question
  let pressureTenderness = null;
  if (/\b(press|pressing|when i press|pressed|touch|touching|tender)\b/i.test(combinedText)) {
    pressureTenderness = !isNegativeShortReply(currentText);
  } else if (priorAssistantText.toLowerCase().includes('press') && (isAffirmativeShortReply(currentText) || isNegativeShortReply(currentText))) {
    pressureTenderness = isAffirmativeShortReply(currentText);
  }

  // Extract symptom names from current and prior utterances
  const currentSymptoms = [];
  const previousSymptoms = [];
  for (const sp of SYMPTOM_PATTERNS) {
    const inPrev = priorUserText ? sp.regex.test(priorUserText) : false;
    const inCurr = sp.regex.test(currentText);
    if (inPrev) previousSymptoms.push(sp.label);
    if (inCurr || inPrev) currentSymptoms.push(sp.label);
  }
  if (pressureTenderness === true && !currentSymptoms.includes('tenderness when pressing')) {
    currentSymptoms.push('tenderness when pressing');
  }

  // Track already-answered questions so we do not repeat them
  const alreadyAnswered = new Set();
  if (bodyLocation) alreadyAnswered.add('location');
  if (SUB_LOCATION_PATTERN.test(combinedText) || palmInference.isCentralPalm || (bodyLocation && bodyLocation !== 'hand' && bodyLocation !== 'head' && bodyLocation !== 'stomach / abdomen')) {
    alreadyAnswered.add('subLocation');
  }
  if (palmInference.palmConfirmed) alreadyAnswered.add('palmConfirmation');
  if (pressureTenderness !== null) alreadyAnswered.add('pressureTenderness');
  if (duration) alreadyAnswered.add('duration');
  if (severity) alreadyAnswered.add('severity');

  // Identify missing clarifications without repeating already answered slots
  const missingInformation = [];
  if (bodyLocation === 'hand' && !alreadyAnswered.has('subLocation')) {
    missingInformation.push('exact part of the hand (palm, back of hand, fingers, or wrist)');
  }
  if (palmInference.isCentralPalm && pressureTenderness === null) {
    missingInformation.push('whether pressing that central palm area or gripping increases the pain');
  }
  if (!duration && currentSymptoms.length > 0) {
    missingInformation.push('how long the symptom has lasted');
  }
  if (!severity && currentSymptoms.length > 0) {
    missingInformation.push('severity level (mild/moderate/severe or 1-10)');
  }

  const frequency = FREQUENCY_PATTERNS.find(f => normCombined.includes(f)) || null;
  const triggeringFactors = TRIGGER_PATTERNS.filter(tp => tp.regex.test(combinedText)).map(tp => tp.label);
  const relievingFactors = RELIEVING_PATTERNS.filter(rp => rp.regex.test(combinedText)).map(rp => rp.label);

  let mainHealthConcern = null;
  if (palmInference.isCentralPalm) {
    mainHealthConcern = `${laterality ? laterality + ' ' : ''}central palm pain${pressureTenderness ? ' (worse when pressing)' : ''}`;
  } else if (bodyLocation && currentSymptoms.length > 0) {
    mainHealthConcern = `${laterality ? laterality + ' ' : ''}${bodyLocation} ${currentSymptoms[0]}`;
  } else if (currentSymptoms.length > 0) {
    mainHealthConcern = currentSymptoms.slice(0, 2).join(' and ');
  } else {
    mainHealthConcern = currentText.slice(0, 80);
  }

  // Build focused clean RAG search query (prevents generic pronouns / filler words polluting RAG)
  const searchTerms = [];
  if (palmInference.isCentralPalm || bodyLocation === 'hand' || bodyLocation === 'palm') {
    searchTerms.push('hand palm central palm tendonitis carpal tunnel sprain injury');
  } else if (bodyLocation) {
    searchTerms.push(bodyLocation);
  }
  if (currentSymptoms.length) {
    searchTerms.push(...currentSymptoms.map(s => s === 'tenderness when pressing' ? 'tenderness strain injury' : s));
  }
  if (!searchTerms.length) {
    searchTerms.push(currentText);
  }
  const focusedSearchQuery = [...new Set(searchTerms)].join(' ').trim();

  // Summarize long history cleanly (>8 messages)
  let conversationSummary = null;
  if (history.length > 8) {
    const earlier = history.slice(0, -6).filter(m => m.role === 'user').map(m => String(m.content || '').slice(0, 90));
    if (earlier.length) {
      conversationSummary = `Earlier in this consultation, patient noted: ${earlier.join('; ')}`;
    }
  }

  return {
    currentText,
    combinedText,
    normCombined,
    primaryConcern: mainHealthConcern,
    mainHealthConcern,
    symptoms: [...new Set(currentSymptoms)],
    associatedSymptoms: [...new Set(currentSymptoms)].slice(1),
    previousSymptoms: [...new Set(previousSymptoms)],
    bodyLocation,
    detectedLocations,
    laterality,
    duration,
    severity,
    frequency,
    triggeringFactors,
    relievingFactors,
    pressureTenderness,
    palmInference,
    alreadyAnswered: Array.from(alreadyAnswered),
    missingInformation,
    focusedSearchQuery,
    conversationSummary,
    priorAssistantText,
    patientRequest: currentText
  };
}

function classifyQueryIntent({ text, history = [], nlu, image, isEmergency }) {
  const cur = String(text || '').trim();
  const lower = cur.toLowerCase();

  if (isEmergency) return 'emergency_symptoms';
  if (image?.base64) return 'symptom_description';

  // Explicit prevention/disease/medicine/report topics take precedence even inside an ongoing conversation
  if (isMedicineIntent(cur)) return 'medicine_information';

  if (/\b(lab report|blood test|cbc|hba1c|a1c|cholesterol|lipid profile|creatinine|bilirubin|sgot|sgpt|tsh|platelet|hemoglobin|ecg|mri|ct scan|x-ray|report says|test result|normal range)\b/i.test(lower)) {
    return 'medical_report_explanation';
  }

  if (/\b(first aid|how do i treat a minor burn|minor burn|minor cut|nosebleed|choking steps|sprain care|fainting first aid|cpr steps)\b/i.test(lower)) {
    return 'first_aid_guidance';
  }

  if (/\b(prevent|prevention|preventive|screening|mammogram|pap smear|colonoscopy|reduce my risk|reduce the risk|lower risk|lower my risk|avoid getting|diet|nutrition|healthy eating|exercise|physical activity|vaccine|vaccination|immunization)\b/i.test(lower)) {
    return 'disease_prevention';
  }

  // Non-medical filter before general "what is / explain" educational routing
  const hasMedicalContext = Boolean(nlu?.symptoms?.length || nlu?.bodyLocation || /\b(health|medical|doctor|hospital|medicine|symptom|pain|paining|fever|disease|illness|infection|diet|sleep|stress|mental|anatomy|first aid|wound|burn|allergy|blood|heart|lung|kidney|liver|stomach|skin|hand|palm|head|dizzy|diabetes|hypertension|simtomeus|vaccine|anemia|asthma|dengue|malaria|typhoid|pneumonia|thyroid|uti|gerd|stroke|pregnancy|pregnant|pediatric|elderly|guillain|rare disease)\b/i.test(lower));
  if (!hasMedicalContext && /\b(javascript|python|code|react|programming|weather|cricket|football|movie|song|recipe|math|calculate|capital of|translate this code|stock market)\b/i.test(lower)) {
    return 'non_medical_question';
  }

  if (/^(what is|what are|tell me about|explain|difference between|causes of|risk factors for|complications of)\b/i.test(lower) &&
    !/\b(my |i have|i am having|hurts|hurting|pain in my)\b/i.test(lower)) {
    return 'disease_information';
  }

  // Symptom clarification: short reply or direct answer to an ongoing symptom thread
  const hasOngoingSymptomThread = history.length > 0 && Boolean(nlu?.previousSymptoms?.length || nlu?.bodyLocation);
  const isClarificationPhrase =
    /\b(center|centre|middle|palm|forehead|temples|left|right|since yesterday|for \d+|started|days? ago|yes|yeah|no|especially|when pressing|mild|moderate|severe)\b/i.test(lower) ||
    Boolean(nlu?.priorAssistantText && cur.split(/\s+/).length <= 8);

  if (hasOngoingSymptomThread && isClarificationPhrase && !/^(what is|tell me about|how can i prevent)\b/i.test(lower)) {
    return 'symptom_clarification';
  }

  if (/\b(i have|i am having|i feel|feeling|experiencing|suffering|since|for \d+ days?|hurts|hurting|hurt|paining|pain|ache|fever|fevr|headache|headche|dizzy|dizziness|cough|cold|rash|itch|bleeding|nausea|vomit|diarrhea|swelling|burn|cut|wound|ulcer|blister|burning urination|shortness of breath|weakness|fatigue|numb|tingling|symptom|simtomeus)\b/i.test(lower)) {
    return 'symptom_description';
  }

  // Follow-up question on an active prior topic (non-symptom or post-assessment)
  if (history.length > 0 && /^(what about|how long|is it|can it|could it|should i|why does|does it|tell me more|what else|and )\b/i.test(lower)) {
    return hasOngoingSymptomThread ? 'symptom_clarification' : 'follow_up_question';
  }

  if (/\b(diabetes|hypertension|asthma|dengue|malaria|typhoid|pneumonia|anemia|thyroid|uti|kidney stone|appendicitis|gerd|stroke)\b/i.test(lower)) {
    return 'disease_information';
  }

  // Default: general healthcare question (do NOT blindly treat educational questions as symptoms)
  return hasMedicalContext ? 'general_healthcare_question' : 'non_medical_question';
}

module.exports = {
  understandPatientMessage,
  classifyQueryIntent,
  isAffirmativeShortReply,
  isNegativeShortReply
};
