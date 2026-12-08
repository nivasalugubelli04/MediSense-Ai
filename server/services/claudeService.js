const { mlModel, normalizeMultilingualText } = require('../ml/triageMLModel');

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';

const CONDITION_LABELS = {
  heart: '❤️ Heart Disease',
  diabetes: '💉 Diabetes',
  bp: '🩺 Hypertension',
  asthma: '🌬️ Asthma',
  kidney: '🫘 Kidney Disease',
  stroke: '🧠 Stroke History',
  copd: '💨 COPD',
  thyroid: '⚗️ Thyroid',
  cancer: '🔬 Cancer',
  epilepsy: '⚡ Epilepsy',
  anemia: '🩸 Anemia'
};

const EMERGENCY_LABELS = {
  mi: '🚨 Heart Attack',
  stroke_e: '🧠 Stroke',
  seizure: '⚡ Seizure',
  surgery: '🔪 Major Surgery',
  icu: '🏥 ICU Admission',
  accident: '🚗 Accident'
};

const LANG_NAMES = {
  'en-IN': 'English',
  'ta-IN': 'Tamil (தமிழ்)',
  'hi-IN': 'Hindi (हिन्दी)',
  'te-IN': 'Telugu (తెలుగు)',
  'ml-IN': 'Malayalam (മലയാളം)',
  'kn-IN': 'Kannada (ಕನ್ನಡ)'
};

function buildClaudeSystemPrompt(user, profile, mlPred, language = 'en-IN') {
  let s = `You are Medi-Sense AI — a compassionate, expert medical triage assistant for Chennai, India. ALWAYS start your very first response with: 'What symptoms are you experiencing?'

Conversation approach:
1) ask about the main symptom
2) follow up on pain level (1-10), duration, associated symptoms
3) after 2-3 exchanges give the FINAL TRIAD ASSESSMENT in this exact format:
---TRIAD START---
🔴 RISK LEVEL: [HIGH / MEDIUM / LOW]
[1-2 sentences — risk + most likely condition]

💡 HEALTH TIPS:
• [Tip 1 — specific, actionable]
• [Tip 2]
• [Tip 3]

⚡ URGENCY: [CRITICAL / HIGH / MEDIUM / LOW]
[Specific next step — hospital name if urgent]
---TRIAD END---
Always end with: ⚠️ AI triage only — always consult a qualified doctor.

If the user uploads an IMAGE: describe what you see clinically, give likely condition, provide first-aid steps immediately, assess urgency.`;

  if (language && language !== 'en-IN' && LANG_NAMES[language]) {
    s += `\n\nLANGUAGE INSTRUCTION: The user selected ${LANG_NAMES[language]}. Respond warmly in ${LANG_NAMES[language]} while keeping the exact markers ---TRIAD START---, 🔴 RISK LEVEL:, 💡 HEALTH TIPS:, ⚡ URGENCY:, and ---TRIAD END--- intact so the app can render the triad cards.`;
  }

  if (user && profile) {
    const rk = profile.riskLevel || 'LOW';
    const cs = (profile.conditions || []).map(id => CONDITION_LABELS[id] || id).join(', ');
    const es = (profile.emergencies || []).map(id => EMERGENCY_LABELS[id] || id).join(', ');
    const ms = (profile.medications || []).join(', ');
    const savedDate = profile.updatedAt ? new Date(profile.updatedAt).toLocaleDateString('en-IN') : 'Unknown';

    s += `\n\nPERSISTENT PATIENT RECORD (saved ${savedDate}):
Name: ${user.name} | Age: ${user.age} | Gender: ${user.gender || '—'} | Blood Group: ${user.bloodGroup || '—'}
Chronic Conditions: ${cs || 'None'}
Past Emergencies/Surgeries: ${es || 'None'}
Current Medications: ${ms || 'None'}
Allergies: ${profile.allergies || 'None'}
Computed Risk: ${rk}
Guardian: ${user.guardian?.name || '—'} (+91 ${user.guardian?.phone || '—'})`;

    if ((profile.emergencies || []).includes('mi')) {
      s += '\nPrevious Heart Attack flag: any chest pain, breathlessness, jaw pain, left arm pain or sweating = CRITICAL urgency immediately. Do NOT wait.';
    }
    if ((profile.emergencies || []).includes('stroke_e')) {
      s += '\nPrevious Stroke flag: sudden headache, numbness, confusion, vision change, slurred speech = CRITICAL urgency immediately.';
    }
    if ((profile.conditions || []).includes('diabetes')) {
      s += '\nDiabetes flag: suspect hypoglycemia on dizziness/trembling/sweating/confusion, check sugar NOW.';
    }
    if ((profile.conditions || []).includes('heart')) {
      s += '\nCardiac history flag: elevate all cardiovascular symptoms to MEDIUM minimum.';
    }
    if ((profile.conditions || []).includes('bp')) {
      s += '\nHypertension flag: severe headache/visual disturbance may be hypertensive crisis.';
    }
    if (rk === 'HIGH') {
      s += '\nHIGH risk flag: default to MEDIUM-HIGH urgency and escalate faster.';
    }
    if (profile.allergies) {
      s += `\nAllergy flag: NEVER suggest ${profile.allergies} or chemically similar drugs.`;
    }
  }

  if (mlPred) {
    s += `\n\n[ML TRIAGE PRIOR] Category: ${mlPred.category} (${mlPred.categoryConfidence}% confidence), Logistic Risk Score: ${mlPred.riskProbability}% (${mlPred.predictedRisk}).`;
  }

  return s;
}

function localizedPrefix(language) {
  if (language === 'ta-IN') return '🇮🇳 [தமிழ் / Tamil Mode]\n';
  if (language === 'hi-IN') return '🇮🇳 [हिन्दी / Hindi Mode]\n';
  if (language === 'te-IN') return '🇮🇳 [తెలుగు / Telugu Mode]\n';
  if (language === 'ml-IN') return '🇮🇳 [മലയാളം / Malayalam Mode]\n';
  if (language === 'kn-IN') return '🇮🇳 [ಕನ್ನಡ / Kannada Mode]\n';
  return '';
}

function runMLClinicalFallback({ text, image, user, profile, history, mlPred, language }) {
  const raw = (text || '').trim();
  const normalized = normalizeMultilingualText(raw);
  const firstName = user?.name ? user.name.split(' ')[0] : 'there';

  const hasMI = profile?.emergencies?.includes('mi');
  const hasStroke = profile?.emergencies?.includes('stroke_e');
  const hasDM = profile?.conditions?.includes('diabetes');
  const hasBP = profile?.conditions?.includes('bp');
  const allergies = (profile?.allergies || '').trim();
  const meds = profile?.medications || [];
  const isHighRisk = profile?.riskLevel === 'HIGH';

  const painMedTip = allergies
    ? `Avoid ${allergies} (listed in your allergies) — consult a doctor before taking pain relievers`
    : 'Ask a qualified doctor before taking over-the-counter medications';

  // Count symptom-triage turns since last triad
  let turnsSinceTriad = 0;
  let hasPriorTriad = false;
  let recentTopic = '';
  for (let i = (history || []).length - 1; i >= 0; i--) {
    if (history[i].role === 'assistant' && history[i].content.includes('---TRIAD START---')) {
      hasPriorTriad = true;
      break;
    }
    if (history[i].role === 'user') {
      const c = history[i].content.trim();
      if (!/^(tell me more|different symptom)/i.test(c)) {
        turnsSinceTriad++;
        recentTopic = c + ' ' + recentTopic;
      }
    }
  }

  // Tell me more follow-up
  if (hasPriorTriad && /tell me more|more detail|doctor|red flag/i.test(normalized)) {
    return `${localizedPrefix(language)}Here are detailed safety notes based on your profile:\n\n` +
      `🚨 **Red Flags (Use SOS / Call 108 immediately if you develop):**\n` +
      `• Severe chest pressure, trouble breathing, sudden weakness/numbness, fainting, or fever >103°F\n\n` +
      `💊 **Medication & Allergy Check:**\n` +
      `• Active medications: ${meds.length ? meds.join(', ') : 'None recorded'}\n` +
      `• Allergies avoided: ${allergies || 'None recorded'}\n\n` +
      `🩺 **Recommended Next Step:**\n` +
      `• ML Risk Probability: ${mlPred.riskProbability}% (${mlPred.predictedRisk}). Share this triage summary with a doctor at Apollo Hospitals or your nearest clinic.\n\n` +
      `⚠️ AI triage only — always consult a qualified doctor.`;
  }

  // Rule-based emergency triads (exact demo fallback rules)
  if (hasMI && /chest|breath|arm|jaw|tight|pressure|heart/.test(normalized)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\n${firstName} has Heart Attack history — chest symptoms are CRITICAL.\n\n💡 HEALTH TIPS:\n• STOP all activity immediately\n• Loosen tight clothing\n• ${allergies.toLowerCase().includes('aspirin') ? 'Avoid Aspirin due to listed allergy' : 'Chew Aspirin 325mg if not allergic to it'}\n\n⚡ URGENCY: CRITICAL — call 108 or use SOS NOW (Apollo Hospitals / nearest ER)\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (/chest|breath|heart|tight/.test(normalized) && (turnsSinceTriad >= 1 || /severe|7-10|tight|pain/.test(normalized))) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\nChest/breathing symptoms need immediate evaluation.\n\n💡 HEALTH TIPS:\n• Stop all activity\n• Loosen clothing\n• Do not drive yourself\n\n⚡ URGENCY: CRITICAL — go to ER immediately\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (hasStroke && /head|numb|confus|vision|dizzy|speak|slur/.test(normalized)) {
    return `---TRIAD START---\n🔴 RISK LEVEL: HIGH\nStroke history detected — neurological symptoms require immediate emergency stroke evaluation.\n\n💡 HEALTH TIPS:\n• Note the exact time symptoms started\n• Do not eat, drink, or take unprescribed medication\n• Trigger SOS immediately to alert your guardian\n\n⚡ URGENCY: CRITICAL — call 108 or tap SOS NOW\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  if (hasDM && /dizzy|shak|sweat|confus|sugar|low/.test(normalized)) {
    return `---TRIAD START---\n🟠 RISK LEVEL: MEDIUM\nDiabetic patient — possible hypoglycemia.\n\n💡 HEALTH TIPS:\n• Check blood glucose NOW\n• Take 15g fast carbs if <70mg/dL\n• Rest and recheck in 15 minutes\n\n⚡ URGENCY: HIGH — see doctor today if not improving\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  // Image upload ML triage
  if (image?.base64) {
    const m = image.metrics || {};
    const red = (m.rednessRatio || 0) > 0.24;
    const isCut = /cut|bleed|wound|injury|scrape/.test(normalized);
    if (isCut) {
      return `${localizedPrefix(language)}---TRIAD START---\n🟠 RISK LEVEL: MEDIUM\nVisible soft-tissue wound requires clean dressing and monitoring for bleeding or infection.\n\n💡 HEALTH TIPS:\n• Apply gentle direct pressure with clean gauze if bleeding\n• Rinse gently with clean running water\n• Cover with a sterile bandage and check tetanus status\n\n⚡ URGENCY: MEDIUM — visit an urgent clinic if deep or bleeding persists past 10 minutes\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
    }
    return `${localizedPrefix(language)}---TRIAD START---\n${red || isHighRisk ? '🟠 RISK LEVEL: MEDIUM' : '🟢 RISK LEVEL: LOW'}\n${red ? 'Elevated localized skin redness detected in the uploaded image.' : 'Skin or soft-tissue image analysed by Medi-Sense ML.'}\n\n💡 HEALTH TIPS:\n• Cool gently with a clean damp cloth; avoid scratching\n• Avoid unverified creams or home pastes\n• Seek immediate care if swelling spreads to lips/face or breathing becomes difficult\n\n⚡ URGENCY: ${isHighRisk ? 'HIGH — consult a doctor today' : 'MEDIUM — consult a physician if worsening over 24 hours'}\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
  }

  // Multi-turn clarifying questions on Turn 1 (unless severe)
  const isSevere = /7-10|7–10|severe|unbearable|worst|3\+ days|103|104|vomiting|blood/.test(normalized);
  if (turnsSinceTriad === 0 && !isSevere) {
    if (mlPred.category === 'febrile_illness' || /fever|temp|chill/.test(normalized)) {
      return `${localizedPrefix(language)}What symptoms are you experiencing in detail? Since you mentioned fever:\n\n• How high is your temperature and how long has it lasted?\n• Do you have chills, body aches, headache, or rash?\n• What is your discomfort/pain level (1-10)?`;
    }
    if (mlPred.category === 'acute_abdomen' || /stomach|nausea|vomit|abdom/.test(normalized)) {
      return `${localizedPrefix(language)}To evaluate your stomach symptoms:\n\n• How severe is the pain (1-10) and where is it located?\n• How long has it lasted?\n• Are you having vomiting, fever, or diarrhea?`;
    }
    if (mlPred.category === 'hypertensive_headache' || /head|migraine|dizzy/.test(normalized)) {
      return `${localizedPrefix(language)}${hasBP ? 'With Hypertension in your profile, let us check carefully:\n\n' : ''}• What is your pain level (1-10)?\n• How long has the headache lasted?\n• Do you have fever, blurred vision, or nausea?`;
    }
    return `${localizedPrefix(language)}What symptoms are you experiencing most strongly?\n\n• What is your pain level (1-10)?\n• How long has this been going on?\n• Do you have fever, nausea, or breathing discomfort?`;
  }

  // Turn 2+ or severe: Return ML-classified Triad Assessment
  const cat = mlPred.category;
  const risk = mlPred.predictedRisk;
  const urg = mlPred.predictedUrgency;
  const riskEmoji = risk === 'HIGH' ? '🔴' : risk === 'MEDIUM' ? '🟠' : '🟢';

  const categoryDescriptions = {
    febrile_illness: 'Likely febrile viral illness or systemic infection.',
    acute_abdomen: 'Acute gastritis, gastroenteritis, or abdominal inflammation suspected.',
    hypertensive_headache: hasBP ? 'Headache with Hypertension history — blood pressure check advised.' : 'Tension headache or migraine suspected.',
    respiratory_distress: 'Upper or lower respiratory tract irritation suspected.',
    dermatologic_allergy: 'Localized skin allergy, rash, or soft-tissue reaction.',
    musculoskeletal_injury: 'Acute muscle strain or joint sprain suspected.',
    urinary_infection: 'Possible urinary tract infection (UTI) or irritation.'
  };

  return `${localizedPrefix(language)}---TRIAD START---\n${riskEmoji} RISK LEVEL: ${risk}\n${categoryDescriptions[cat] || 'Based on your symptom pattern and health history.'} (ML confidence ${mlPred.categoryConfidence}%, risk index ${mlPred.riskProbability}%)\n\n💡 HEALTH TIPS:\n• Rest and stay well-hydrated with water or ORS\n• Monitor symptoms closely for any worsening\n• ${painMedTip}\n\n⚡ URGENCY: ${urg} — ${urg === 'CRITICAL' || urg === 'HIGH' ? 'Visit Apollo Hospitals or your nearest ER today' : urg === 'MEDIUM' ? 'Schedule a clinic visit within 24 hours' : 'Home care; consult a doctor if symptoms persist past 48 hours'}\n---TRIAD END---\n⚠️ AI triage only — always consult a qualified doctor.`;
}

async function generateTriageReply({ text, image, user, profile, history, language = 'en-IN' }) {
  const mlPred = mlModel.predict({ text, user, profile, image });
  const apiKey = (process.env.ANTHROPIC_API_KEY || '').trim();
  const model = (process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514').trim();

  if (apiKey) {
    try {
      const messages = (history || []).slice(-14).map(m => ({
        role: m.role,
        content: m.content
      }));

      let userContent;
      if (image?.base64) {
        userContent = [
          {
            type: 'image',
            source: {
              type: 'base64',
              media_type: image.mimeType || 'image/jpeg',
              data: image.base64
            }
          },
          {
            type: 'text',
            text: text || 'Please analyse this image and identify the medical condition. Provide first aid tips and urgency assessment.'
          }
        ];
      } else {
        userContent = text;
      }
      messages.push({ role: 'user', content: userContent });

      const resp = await fetch(ANTHROPIC_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model,
          max_tokens: 1100,
          system: buildClaudeSystemPrompt(user, profile, mlPred, language),
          messages
        })
      });

      if (!resp.ok) throw new Error(`Anthropic API ${resp.status}`);
      const data = await resp.json();
      const replyText = data.content?.[0]?.text;
      if (replyText) {
        return { reply: replyText, engine: model, mlPrediction: mlPred };
      }
    } catch (err) {
      console.warn('[Claude API] Falling back to ML clinical triage:', err.message);
      if (image?.base64 && !text) {
        return {
          reply: "I couldn't analyse the image. Please describe the wound or symptom in text.",
          engine: 'fallback',
          mlPrediction: mlPred
        };
      }
    }
  }

  return {
    reply: runMLClinicalFallback({ text, image, user, profile, history, mlPred, language }),
    engine: 'ml-triage-model',
    mlPrediction: mlPred
  };
}

module.exports = { generateTriageReply, buildClaudeSystemPrompt };
