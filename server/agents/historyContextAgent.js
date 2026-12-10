// Dedicated Medical History Context Agent (Module 2 & Module 5)
// Applies authorized patient profile fields ONLY when clinically pertinent to the active query.
// Never assumes unprovided history and never leaks raw identifiers.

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

function runHistoryContextAgent({ user, profile, nlu, intent }) {
  const relevantNotes = [];
  const safetyFlags = [];

  if (!profile && !user?.age) {
    return {
      agentName: 'Medical History Context Agent',
      hasRelevantHistory: false,
      relevantNotes: [],
      safetyFlags: [],
      contextBrief: 'No stored medical history provided; evaluate based on current conversation only.'
    };
  }

  const condIds = new Set(profile?.conditions || []);
  const emgIds = new Set(profile?.emergencies || []);
  const allergies = String(profile?.allergies || '').trim();
  const allergiesLower = allergies.toLowerCase();
  const meds = Array.isArray(profile?.medications) ? profile.medications : [];
  const age = Number(user?.age || 0);

  const combinedLower = `${nlu?.combinedText || ''} ${nlu?.mainHealthConcern || ''} ${nlu?.bodyLocation || ''}`.toLowerCase();

  // 1. Diabetes + Foot / Wound / Cut / Numbness / Sugar / Ulcer
  if (condIds.has('diabetes') && /\b(foot|feet|toe|wound|cut|ulcer|blister|sore|heal|numb|tingling|sugar|glucose|thirst|urin|diabetes)\b/i.test(combinedLower)) {
    relevantNotes.push('Authorized history includes **Diabetes**: foot wounds, cuts, blisters, or numbness require extra caution because diabetes can slow healing and mask early nerve/circulation trouble.');
    safetyFlags.push('Diabetes history + foot/wound check: inspect daily, avoid harsh self-treatments, and have a doctor evaluate foot wounds promptly.');
  }

  // 2. Allergies + Medicine or Pain Queries
  if (allergies && (intent === 'medicine_information' || /\b(pain|fever|headache|medicine|tablet|ibuprofen|aspirin|nsaid|antibiotic|penicillin|allergy|rash|hives)\b/i.test(combinedLower))) {
    relevantNotes.push(`Recorded patient allergy: **${allergies}** — any suggested or discussed pain/fever/antibiotic options must be cross-checked against this allergy.`);
    safetyFlags.push(`Known Allergy Alert: Avoid ${allergies} and confirm safe alternatives with a doctor or pharmacist.`);
  }

  // 3. Hypertension / Heart / Kidney Disease + Painkillers / Chest / BP / Dizziness / Swelling
  if ((condIds.has('bp') || condIds.has('heart') || condIds.has('kidney')) &&
      /\b(ibuprofen|diclofenac|naproxen|nsaid|painkiller|medicine|tablet|blood pressure|bp|chest|dizzy|headache|swelling|kidney|urin)\b/i.test(combinedLower)) {
    const labels = ['bp', 'heart', 'kidney'].filter(k => condIds.has(k)).map(k => CONDITION_LABELS[k]);
    relevantNotes.push(`Authorized history includes **${labels.join(' & ')}**: regular NSAIDs (like ibuprofen/diclofenac) and certain cold decongestants can affect blood pressure, heart load, or kidney function.`);
    safetyFlags.push(`${labels.join('/')} precaution: verify pain or cold medications with your physician/pharmacist.`);
  }

  // 4. Asthma / COPD + Breathing / Cough / Inhaler
  if ((condIds.has('asthma') || condIds.has('copd')) && /\b(breath|wheez|cough|chest tightness|inhaler|asthma|copd|aspirin|ibuprofen)\b/i.test(combinedLower)) {
    relevantNotes.push('Authorized history includes **chronic airway condition (Asthma/COPD)** — respiratory symptoms or inhaler failure need earlier clinical review.');
    safetyFlags.push('Airway precaution: follow your prescribed asthma/COPD action plan and seek urgent 112/108 care if rescue inhaler does not relieve breathing difficulty.');
  }

  // 5. Stroke history + Neuro symptoms
  if ((condIds.has('stroke') || emgIds.has('stroke_e')) && /\b(headache|dizzy|weakness|numb|speech|vision|balance)\b/i.test(combinedLower)) {
    relevantNotes.push('Authorized history includes **previous stroke / cerebrovascular risk** — new weakness, numbness, speech, or vision changes require immediate emergency stroke evaluation.');
  }

  // 6. Age-specific precautions (pediatric <16 or older adult >=65) when relevant to fever/meds/falls/dizziness
  if (age > 0 && (age < 16 || age >= 65) && (intent === 'medicine_information' || /\b(fever|dizzy|fall|drowsy|confusion|pain|medicine)\b/i.test(combinedLower))) {
    relevantNotes.push(age >= 65
      ? `Age context (${age} yrs): older adults may be more sensitive to medication side effects, dehydration, and dizziness/fall risks.`
      : `Age context (${age} yrs): pediatric/adolescent dosing and fever care require weight/age-appropriate medical verification (avoid aspirin in viral fevers).`
    );
  }

  // 7. Current medication overlap check when asking about a drug or interaction
  if (meds.length > 0 && intent === 'medicine_information') {
    relevantNotes.push(`Current listed medications on profile: ${meds.join(', ')} — verify potential drug interactions with a pharmacist before adding new medicines.`);
  }

  return {
    agentName: 'Medical History Context Agent',
    hasRelevantHistory: relevantNotes.length > 0,
    relevantNotes,
    safetyFlags,
    contextBrief: relevantNotes.length
      ? relevantNotes.join(' ')
      : 'Stored patient profile checked; no specific profile conflict or risk factor directly triggered by this query.'
  };
}

module.exports = { runHistoryContextAgent };
