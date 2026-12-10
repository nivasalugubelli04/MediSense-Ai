const { normalizeAndExpand } = require('../rag/vectorStore');

const CONDITION_LABELS = {
  heart: 'Heart Disease',
  diabetes: 'Diabetes',
  bp: 'Hypertension',
  asthma: 'Asthma',
  kidney: 'Kidney Disease',
  stroke: 'Stroke History',
  copd: 'COPD',
  thyroid: 'Thyroid Disorder',
  cancer: 'Cancer History',
  epilepsy: 'Epilepsy',
  anemia: 'Anemia'
};

const EMERGENCY_LABELS = {
  mi: 'Previous Heart Attack',
  stroke_e: 'Previous Stroke',
  seizure: 'Seizure History',
  surgery: 'Major Surgery',
  icu: 'ICU Admission',
  accident: 'Major Trauma/Accident'
};

function extractConversationContext({ text, history = [], user, profile, language = 'en-IN' }) {
  const currentText = String(text || '').trim();
  const normalizedCurrent = normalizeAndExpand(currentText);

  // Collect conversation history from the current symptom thread (since greeting or topic switch)
  const activeUserUtterances = [];
  const priorAssistantQuestions = [];
  let intakeTurns = 0;

  for (let i = history.length - 1; i >= 0; i--) {
    const m = history[i];
    if (m.role === 'user') {
      const c = String(m.content || '').trim();
      if (/^(different symptom|new topic|reset)$/i.test(c)) break;
      activeUserUtterances.unshift(c);
      intakeTurns++;
    } else if (m.role === 'assistant') {
      if (m.content && m.content.includes('---TRIAD START---')) {
        // Stop accumulating symptom thread once a full structured assessment was completed unless user follows up immediately
        break;
      }
      priorAssistantQuestions.unshift(String(m.content || ''));
    }
  }

  const combinedSymptomText = [...activeUserUtterances, currentText].filter(Boolean).join(' ').trim();
  const normalizedCombined = normalizeAndExpand(combinedSymptomText);

  const durationMatch = normalizedCombined.match(/\b(\d+\s*(?:min|mins|minute|minutes|hr|hrs|hour|hours|day|days|week|weeks|month|months)|two days|three days|yesterday|today|since morning|for days)\b/i);
  const severityMatch = normalizedCombined.match(/\b(10|[1-9])\s*(?:\/\s*10|out of 10)?\b|mild|moderate|severe|slight|slightly|unbearable|worst/i);
  const tempMatch = normalizedCombined.match(/\b(9[89]|10[0-6](?:\.\d)?)\s*(?:f|°f|c|°c)?\b/i);

  const locationKeywords = [
    'central palm', 'palm', 'back of hand', 'fingers', 'thumb', 'wrist', 'hand',
    'forehead', 'temple', 'temples', 'back of head', 'one side', 'left arm', 'right arm',
    'lower right', 'upper stomach', 'stomach', 'abdomen', 'belly', 'chest', 'throat',
    'flank', 'lower back', 'ankle', 'knee', 'neck', 'eye', 'behind eyes', 'shoulder', 'elbow', 'foot'
  ];
  const locationsFound = locationKeywords.filter(loc => normalizedCombined.includes(loc));

  const conditions = (profile?.conditions || []).map(id => CONDITION_LABELS[id] || id);
  const emergencies = (profile?.emergencies || []).map(id => EMERGENCY_LABELS[id] || id);
  const medications = profile?.medications || [];
  const allergies = (profile?.allergies || '').trim();

  // Confidential backend summary (avoid sending raw phone/full address to external APIs)
  const patientSummary = [
    user?.age ? `Age: ${user.age}` : null,
    user?.gender ? `Gender: ${user.gender}` : null,
    conditions.length ? `Chronic Conditions: ${conditions.join(', ')}` : null,
    emergencies.length ? `Past Emergencies: ${emergencies.join(', ')}` : null,
    medications.length ? `Current Medications: ${medications.join(', ')}` : null,
    allergies ? `Known Allergies: ${allergies}` : null
  ].filter(Boolean).join(' | ');

  return {
    currentText,
    normalizedCurrent,
    combinedSymptomText,
    normalizedCombined,
    activeUserUtterances,
    priorAssistantQuestions,
    intakeTurns,
    language,
    extracted: {
      duration: durationMatch ? durationMatch[0] : null,
      severity: severityMatch ? severityMatch[0] : null,
      temperature: tempMatch ? tempMatch[0] : null,
      locations: locationsFound,
      hasFollowUpSymptom: activeUserUtterances.length > 0
    },
    profileMeta: {
      conditionIds: profile?.conditions || [],
      emergencyIds: profile?.emergencies || [],
      medications,
      allergies,
      riskLevel: profile?.riskLevel || 'LOW',
      age: Number(user?.age || 0),
      firstName: user?.name ? user.name.split(' ')[0] : ''
    },
    patientSummary
  };
}

module.exports = {
  extractConversationContext,
  CONDITION_LABELS,
  EMERGENCY_LABELS
};
