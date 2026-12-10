const { CHENNAI_HOSPITALS } = require('../data/hospitals');
const { rankHospitals } = require('../services/geoService');

const EMERGENCY_RULES = [
  {
    id: 'cardiac_emergency',
    title: 'Possible Cardiac Emergency',
    pattern: /\b(chest pain|chest pressure|chest tightness|crushing chest|squeezing chest|angina|heart attack)\b|((chest|heart).*(left arm|jaw|sweat|breath|dizzy|nausea))/,
    profileBoost: (ctx) => ctx.profileMeta.emergencyIds.includes('mi') && /\b(chest|breath|left arm|jaw|tight|pressure)\b/.test(ctx.normalizedCurrent),
    guidance: [
      'Stop all physical exertion immediately and sit or recline calmly.',
      'Do NOT drive yourself to the hospital.',
      'Call India Emergency 112 or Ambulance 108, or tap the MediSense SOS button below immediately.'
    ],
    source: 'WHO / CDC Cardiovascular Emergency Guidelines',
    url: 'https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)'
  },
  {
    id: 'respiratory_emergency',
    title: 'Severe Breathing Difficulty / Airway Emergency',
    pattern: /\b(cannot breathe|can't breathe|struggling to breathe|severe shortness of breath|blue lips|turning blue|choking|inhaler not helping|gasping)\b/,
    profileBoost: () => false,
    guidance: [
      'Sit upright immediately — do NOT lie flat.',
      'If choking and unable to cough/speak, perform emergency first aid / abdominal thrusts if trained.',
      'Call India Emergency 112 or Ambulance 108 immediately, or tap the SOS button.'
    ],
    source: 'CDC / NHLBI Respiratory Emergency Guidance',
    url: 'https://www.cdc.gov/asthma/faqs.htm'
  },
  {
    id: 'stroke_emergency',
    title: 'Possible Acute Stroke Warning Signs (FAST)',
    pattern: /\b(face drooping|arm weakness|slurred speech|cannot speak|can't speak|unable to speak|difficulty speaking|trouble speaking|one side numbness|one side weakness|thunderclap headache|worst headache of my life|sudden paralysis)\b|\b(sudden (?:weakness|numbness).*(?:hand|arm|leg|face|side)|(?:weakness|numbness) in (?:my |the )?(?:left |right )?(?:hand|arm|leg|face).*(?:speaking|speech|vision|face|droop|confus))\b/i,
    profileBoost: (ctx) => ctx.profileMeta.emergencyIds.includes('stroke_e') && /\b(numb|slur|face|vision loss|confusion|weakness|worst headache)\b/.test(ctx.normalizedCurrent),
    guidance: [
      'Note the EXACT time the symptoms were first noticed (critical for hospital stroke treatment).',
      'Do NOT give food, water, or any oral medication.',
      'Call 112 / 108 or tap the MediSense SOS button immediately to reach a stroke-capable emergency center.'
    ],
    source: 'CDC / WHO Stroke Warning Signs',
    url: 'https://www.cdc.gov/stroke/signs-symptoms/index.html'
  },
  {
    id: 'anaphylaxis_emergency',
    title: 'Possible Severe Allergic Reaction (Anaphylaxis)',
    pattern: /\b(anaphylaxis|throat closing|throat swelling|tongue swelling|lip swelling.*breath|lips swollen|cannot swallow.*hives)\b/,
    profileBoost: () => false,
    guidance: [
      'Call 112 / 108 or tap MediSense SOS immediately.',
      'If an epinephrine auto-injector (EpiPen) is prescribed and available, use it right away.',
      'Lie flat with legs elevated unless breathing is difficult or vomiting.'
    ],
    source: 'MedlinePlus / NIH Anaphylaxis Guidance',
    url: 'https://medlineplus.gov/anaphylaxis.html'
  },
  {
    id: 'unconscious_seizure_bleed',
    title: 'Unconsciousness, Active Seizure, or Severe Uncontrolled Bleeding',
    pattern: /\b(unconscious|unresponsive|passed out.*not waking|active seizure|seizure.*minutes|convulsion|severe bleeding|bleeding won't stop|spurting blood|vomiting blood|coughing up blood)\b/,
    profileBoost: () => false,
    guidance: [
      'Call 112 / Ambulance 108 or tap MediSense SOS immediately.',
      'For external bleeding: apply firm, continuous direct pressure with a clean cloth or sterile gauze.',
      'For seizures: gently place on one side, cushion the head, and NEVER put anything in the mouth.'
    ],
    source: 'WHO / NHS Emergency First Aid Guidance',
    url: 'https://www.nhs.uk/conditions/first-aid/'
  },
  {
    id: 'poisoning_overdose_emergency',
    title: 'Suspected Poisoning or Medication Overdose Emergency',
    pattern: /\b(poison|poisoning|overdose|overdosed|took too many (?:pills|tablets|capsules|medicines)|swallowed (?:bleach|chemical|pesticide|acid|detergent|kerosene|cleaner|poison)|accidental ingestion)\b/i,
    profileBoost: () => false,
    guidance: [
      'Call India Emergency 112 / Ambulance 108 immediately, or contact the AIIMS National Poisons Information Centre (24x7 toll-free: 1800-116-117).',
      'Do NOT induce vomiting or give home antidotes unless explicitly instructed by a poison control specialist or physician.',
      'Keep the container, tablet strip, or chemical label with you to show emergency medical staff.'
    ],
    source: 'WHO / MedlinePlus Poisoning & Overdose Guidance',
    url: 'https://medlineplus.gov/poisoning.html'
  },
  {
    id: 'mental_health_crisis',
    title: 'Urgent Mental Health & Crisis Support',
    pattern: /\b(suicide|kill myself|end my life|self harm|self-harm|want to die)\b/,
    profileBoost: () => false,
    guidance: [
      'You are not alone — please reach immediate human support right now.',
      'In India, call Tele-MANAS 24/7 Mental Health Helpline: 14416 (or 1-800-891-4416), KIRAN: 1800-599-0019, or Emergency 112.',
      'Reach out to a trusted family member, guardian, or go to the nearest emergency hospital.'
    ],
    source: 'MoHFW India Tele-MANAS / WHO Mental Health',
    url: 'https://www.who.int/news-room/fact-sheets/detail/mental-health-strengthening-our-response'
  }
];

function detectEmergency(ctx, userLocation) {
  const textToCheck = `${ctx.normalizedCurrent} ${ctx.normalizedCurrent !== ctx.normalizedCombined ? ctx.normalizedCombined : ''}`;

  for (const rule of EMERGENCY_RULES) {
    const matched = rule.pattern.test(ctx.normalizedCurrent) || rule.profileBoost(ctx) ||
      (ctx.intakeTurns <= 1 && rule.pattern.test(textToCheck));
    if (matched) {
      const lat = Number(userLocation?.lat || 13.0827);
      const lng = Number(userLocation?.lng || 80.2707);
      const nearest = rankHospitals(lat, lng, CHENNAI_HOSPITALS)[0];

      const reply = [
        `---TRIAD START---`,
        `🔴 RISK LEVEL: HIGH`,
        `EMERGENCY WARNING — ${rule.title}. Do not wait or delay emergency evaluation.`,
        ``,
        `💡 HEALTH TIPS:`,
        ...rule.guidance.map(g => `• ${g}`),
        ``,
        `⚡ URGENCY: CRITICAL — Call 112 / Ambulance 108 immediately, or tap the MediSense SOS button below (nearest mapped facility: ${nearest?.name || 'Nearest Emergency Hospital'}${nearest?.phone ? ', ' + nearest.phone : ''}). Note: Emergency services have NOT been contacted yet unless you trigger SOS or dial 112/108.`,
        `---TRIAD END---`,
        `⚠️ Medical emergency guidance only — please contact 112 / 108 or go to the nearest ER immediately.`
      ].join('\n');

      return {
        isEmergency: true,
        ruleId: rule.id,
        title: rule.title,
        nearestHospital: nearest || null,
        emergencyNumbers: ['112', '108'],
        sosActionAvailable: true,
        citations: [
          {
            title: rule.title,
            source: rule.source,
            url: rule.url,
            publishedDate: '2025'
          }
        ],
        reply
      };
    }
  }

  return { isEmergency: false };
}

module.exports = { detectEmergency, EMERGENCY_RULES };
