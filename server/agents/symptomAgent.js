const { vectorStore } = require('../rag/vectorStore');
const { queryMedlinePlus, queryPubMedCitations } = require('../services/externalMedicalApis');
const { DISEASE_KNOWLEDGE_BASE } = require('../data/medicalDatasets');
const { filterRelevantExternalDocs, validateCitations } = require('./responseValidator');

function formatBodyPhrase(nlu) {
  if (!nlu?.bodyLocation) return 'your symptoms';
  const sidePrefix = nlu.laterality ? `${nlu.laterality} ` : '';
  return `${sidePrefix}${nlu.bodyLocation}`;
}

function buildSymptomFollowUpQuestion(ctx, nlu) {
  const norm = ctx.normalizedCombined;
  const sidePrefix = nlu?.laterality ? `${nlu.laterality} ` : '';
  const hasDuration = Boolean(nlu?.duration || ctx.extracted.duration);
  const hasSeverity = Boolean(nlu?.severity || ctx.extracted.severity);
  const bodyLoc = nlu?.bodyLocation || '';

  // Case 1: Hand pain before sub-location (palm / back / fingers / wrist) is known
  if (bodyLoc === 'hand' && !nlu?.alreadyAnswered?.includes('subLocation')) {
    const questions = [
      `• **Which part of your ${sidePrefix}hand** hurts — the center of your palm, the back of your hand, your fingers/thumb, or your wrist?`
    ];
    if (!hasDuration) questions.push('• **How long** has it been hurting, and did it start after gripping, lifting, or a minor bump?');
    if (!hasSeverity) questions.push('• Are you noticing any **swelling, numbness, or tingling**?');
    return `I can help you understand what might be causing your ${sidePrefix}hand pain. To narrow down relevant information:\n\n${questions.join('\n')}`;
  }

  // Case 2: User clarified "in the center" / "center of my hand" -> confirm central palm cleanly
  if (nlu?.palmInference?.isCentralPalm && (nlu.palmInference.needsPalmConfirmation || nlu.pressureTenderness === null)) {
    const lines = [];
    if (nlu.palmInference.needsPalmConfirmation) {
      lines.push(`Thank you for clarifying. It sounds like you are referring to the **center of your ${sidePrefix}palm** — please let me know if you meant a different area of your hand.`);
    } else {
      lines.push(`Got it — the pain is in the **center of your ${sidePrefix}palm**.`);
    }
    const followQuestions = [];
    if (nlu.pressureTenderness === null) {
      followQuestions.push('• Is it painful when you **press on that central area** of your palm or when you grip/squeeze objects?');
    }
    if (!hasDuration) {
      followQuestions.push('• **When did it start**, and do you recall any recent strain, repetitive hand use, or impact?');
    }
    if (!hasSeverity) {
      followQuestions.push('• Is there any **swelling, warmth, finger stiffness, or tingling/numbness**?');
    }
    if (followQuestions.length) {
      lines.push('', ...followQuestions);
    }
    return lines.join('\n');
  }

  // Case 3: Abdominal / stomach pain intake (strictly focused on GI / abdomen)
  if (bodyLoc.includes('stomach') || bodyLoc.includes('abdomen')) {
    const questions = [];
    if (!nlu?.alreadyAnswered?.includes('subLocation')) {
      questions.push('• **Where in your abdomen** is the discomfort strongest (upper stomach, lower right belly, around the navel, or cramping all over)?');
    }
    if (!hasDuration) questions.push('• **How long** has your stomach been hurting, and did it start suddenly or gradually?');
    if (!hasSeverity) questions.push('• **How severe** is the pain (mild, moderate, severe, or 1–10)?');
    questions.push('• Are you experiencing any **nausea, vomiting, acidity/heartburn, diarrhea, or fever**?');
    return `I understand you are having **${formatBodyPhrase(nlu)}**. To give you relevant educational information:\n\n${questions.slice(0, 3).join('\n')}\n\n⚠️ *Seek urgent medical care if abdominal pain becomes severe or rigid, localizes sharply to the lower right belly with fever, or comes with persistent vomiting or blood in stool.*`;
  }

  // Case 4: Fever + headache combination
  if (/\bfever\b/.test(norm) && /\bheadache|migraine\b/.test(norm)) {
    const questions = [];
    if (!hasDuration) questions.push('• **How many days** have you had the fever and headache, and what was your highest temperature reading?');
    questions.push('• Do you also have **body aches, chills, nausea, pain behind your eyes, or sensitivity to light**?');
    questions.push('• Are you able to keep fluids down comfortably?');
    return `Fever together with headache commonly occurs with viral infections, flu-like illnesses, dehydration, or other febrile infections. To share the most relevant guidance:\n\n${questions.slice(0, 3).join('\n')}\n\n⚠️ *Seek urgent medical attention if you develop a severe stiff neck, confusion, extreme drowsiness, persistent vomiting, breathing difficulty, or unusual bleeding/rash.*`;
  }

  // Case 5: Headache + dizziness multi-turn
  if (/\bheadache|migraine\b/.test(norm) && ctx.extracted.hasFollowUpSymptom && /\bdizzy|dizziness|vertigo\b/.test(norm)) {
    return `Thank you for explaining. Experiencing **headache alongside dizziness** can have several possible causes (such as dehydration, tension/migraine, inner-ear issues, blood pressure changes, or low blood sugar). To help give you more relevant educational information:\n\n` +
      (!nlu?.alreadyAnswered?.includes('subLocation') ? `• **Where** in your head is the pain strongest (forehead, temples, one side, or back of head)?\n` : '') +
      (!hasSeverity ? `• **How severe** is the discomfort (mild, moderate, or 1–10)?\n` : '') +
      `• Are you having any **other symptoms** like fever, blurred vision, nausea/vomiting, neck stiffness, or recent dehydration?\n\n` +
      `⚠️ *Seek urgent care immediately if you develop sudden worst "thunderclap" pain, weakness/numbness on one side, slurred speech, confusion, or fainting.*`;
  }

  if (/\bheadache|migraine\b/.test(norm) && !nlu?.alreadyAnswered?.includes('subLocation')) {
    return `I can help you understand possible causes${hasDuration ? ` of your headache (${nlu?.duration || ctx.extracted.duration})` : ''}. Could you describe **where the headache occurs** (forehead, one side, temples, back of head) and whether you have **other symptoms** such as dizziness, nausea, fever, or vision changes?`;
  }

  const questions = [];
  if (!nlu?.alreadyAnswered?.includes('location') && /\bpain|ache|cramp|rash|swelling\b/.test(norm)) {
    questions.push('• **Where** exactly is the discomfort or symptom located?');
  }
  if (!hasDuration) questions.push('• **How long** have these symptoms been going on?');
  if (!hasSeverity) questions.push('• **How severe** is the discomfort (mild, moderate, severe, or 1–10)?');
  questions.push('• Are you experiencing any **associated symptoms** (such as fever, nausea, shortness of breath, dizziness, or rash)?');

  const topicSummary = nlu?.mainHealthConcern && !/^it'?s?\b/i.test(nlu.mainHealthConcern)
    ? ` about **${nlu.mainHealthConcern}**`
    : '';
  return `Thank you for sharing${topicSummary}. To understand your situation better before sharing educational guidance:\n\n${questions.slice(0, 3).join('\n')}`;
}

function matchRelevantConditions(normalizedText, nlu) {
  const matches = [];
  const bodyLoc = (nlu?.bodyLocation || '').toLowerCase();

  for (const d of DISEASE_KNOWLEDGE_BASE) {
    // Hard topical exclusion: do NOT include abdominal/UTI/dengue in hand-only complaints unless their symptoms exist
    if ((bodyLoc.includes('palm') || bodyLoc.includes('hand')) && ['acute_abdomen', 'urinary_infection', 'febrile_illness'].includes(d.category)) {
      if (!/\b(stomach|abdomen|belly|urin|fever|dengue)\b/.test(normalizedText)) continue;
    }
    if ((bodyLoc.includes('stomach') || bodyLoc.includes('abdomen')) && ['musculoskeletal_hand', 'musculoskeletal_injury', 'urinary_infection'].includes(d.category)) {
      if (!/\b(hand|palm|urin|flank|kidney)\b/.test(normalizedText)) continue;
    }

    const matchedSyms = [];
    for (const s of [...d.primarySymptoms, ...d.secondarySymptoms]) {
      if (normalizedText.includes(s)) matchedSyms.push(s);
    }
    if (matchedSyms.length > 0) {
      matches.push({
        id: d.id,
        name: d.name,
        specialty: d.specialty,
        hospitalRecommendation: d.hospitalRecommendation,
        baseUrgency: d.baseUrgency,
        summary: d.summary,
        firstAidTips: d.firstAidTips,
        recommendedTests: d.tests || d.recommendedTests,
        matchedSymptoms: [...new Set(matchedSyms)].slice(0, 5)
      });
    }
  }
  matches.sort((a, b) => b.matchedSymptoms.length - a.matchedSymptoms.length);
  return matches.slice(0, 3);
}

async function runSymptomAgent({ ctx, nlu, historyContext, intent = 'symptom_description', image }) {
  const searchQuery = nlu?.focusedSearchQuery || ctx.combinedSymptomText || ctx.currentText || 'skin rash wound';
  const [ragHits, rawMedlineDocs, rawPubmedDocs] = await Promise.all([
    vectorStore.search(searchQuery, { topK: 4 }),
    queryMedlinePlus(searchQuery, 2),
    queryPubMedCitations(searchQuery, 2)
  ]);

  const medlineDocs = filterRelevantExternalDocs(rawMedlineDocs, nlu, intent);
  const pubmedDocs = filterRelevantExternalDocs(rawPubmedDocs, nlu, intent);

  const evidence = [];
  const rawCitations = [];
  for (const r of ragHits) {
    evidence.push(r);
    rawCitations.push({ id: r.id, title: r.title, source: r.source, url: r.url, publishedDate: r.publishedDate });
  }
  for (const mp of medlineDocs) {
    evidence.push(mp);
    rawCitations.push({ title: mp.title, source: mp.source, url: mp.url, publishedDate: mp.publishedDate });
  }
  for (const pm of pubmedDocs) {
    evidence.push({ title: pm.title, source: pm.source, url: pm.url, publishedDate: pm.publishedDate, content: `${pm.title} (${pm.journal}, ${pm.publishedDate})` });
    rawCitations.push({ pmid: pm.pmid, title: pm.title, source: pm.source, url: pm.url, publishedDate: pm.publishedDate });
  }

  const matchedConditions = matchRelevantConditions(`${ctx.normalizedCombined} ${nlu?.focusedSearchQuery || ''}`, nlu);

  const hasAnyDuration = Boolean(nlu?.duration || ctx.extracted.duration);
  const hasAnySeverity = Boolean(nlu?.severity || ctx.extracted.severity);
  const missingBothDurationAndSeverity = !hasAnyDuration && !hasAnySeverity;

  const isHandPendingLocation = nlu?.bodyLocation === 'hand' && !nlu?.alreadyAnswered?.includes('subLocation');
  const isPalmAskingPressure = Boolean(nlu?.palmInference?.isCentralPalm && (nlu.palmInference.needsPalmConfirmation || nlu.pressureTenderness === null) && ctx.intakeTurns <= 2);
  const isHeadacheMissingLocation = !image?.base64 && ctx.intakeTurns === 0 && /\bheadache|migraine\b/.test(ctx.normalizedCombined) && !nlu?.alreadyAnswered?.includes('subLocation');
  const isTurn2HeadacheDizzyAsk = !image?.base64 && ctx.intakeTurns === 1 && /\bheadache\b/.test(ctx.normalizedCombined) && /\bdizzy|dizziness\b/.test(ctx.normalizedCurrent) && !nlu?.alreadyAnswered?.includes('subLocation') && !hasAnySeverity;

  const needsClarifyingIntake = !image?.base64 && (
    isHandPendingLocation ||
    isPalmAskingPressure ||
    isHeadacheMissingLocation ||
    isTurn2HeadacheDizzyAsk ||
    (ctx.intakeTurns === 0 && !nlu?.pressureTenderness && missingBothDurationAndSeverity) ||
    (ctx.intakeTurns === 1 && missingBothDurationAndSeverity && /\bbody pain|fever|headache\b/.test(ctx.normalizedCombined))
  );

  let fallbackReply = '';
  if (needsClarifyingIntake) {
    fallbackReply = buildSymptomFollowUpQuestion(ctx, nlu);
  } else if (image?.base64) {
    const redness = image?.metrics?.rednessRatio || 0;
    fallbackReply = [
      `---TRIAD START---`,
      `🟠 RISK LEVEL: MEDIUM`,
      `Visual symptom attachment reviewed${redness > 0.24 ? ' (elevated localized redness noted in uploaded image)' : ''}. Visual photos alone cannot confirm a skin or soft-tissue diagnosis; a clinician should inspect the site directly.`,
      ``,
      `💡 HEALTH TIPS:`,
      `• Keep the area clean with mild soap and clean running water; avoid scratching or unverified home pastes`,
      `• Cover minor clean cuts lightly with sterile gauze; cool minor burns under cool running water for 15–20 minutes`,
      `• Seek prompt medical evaluation if redness spreads, feels hot, oozes pus, or bleeding does not stop`,
      ``,
      `⚡ URGENCY: MEDIUM — Common possible causes include localized dermatitis, minor trauma, or superficial skin infection; seek urgent care (112/108) if facial/lip swelling, severe bleeding, or fever occurs.`,
      `---TRIAD END---`,
      `⚠️ Visual AI information is not a medical diagnosis — always consult a qualified healthcare professional.`
    ].join('\n');
  } else {
    const primary = matchedConditions[0];
    const commonCauses = matchedConditions
      .filter(c => c.baseUrgency !== 'CRITICAL')
      .map(c => c.name);
    const hasHighFlag = primary?.baseUrgency === 'HIGH' || ctx.profileMeta.riskLevel === 'HIGH';
    const riskLevel = hasHighFlag ? 'HIGH' : primary?.baseUrgency === 'MEDIUM' ? 'MEDIUM' : 'LOW';
    const riskEmoji = riskLevel === 'HIGH' ? '🔴' : riskLevel === 'MEDIUM' ? '🟠' : '🟢';

    const concernPhrase = formatBodyPhrase(nlu);
    const symptomListText = nlu?.symptoms?.length ? nlu.symptoms.join(', ') : concernPhrase;
    const contextExtra = [
      nlu?.duration ? `duration: ${nlu.duration}` : null,
      nlu?.frequency ? `pattern: ${nlu.frequency}` : null,
      nlu?.triggeringFactors?.length ? `trigger: ${nlu.triggeringFactors.join(', ')}` : null
    ].filter(Boolean).join('; ');
    const reportedSummary = `Based on your reported **${nlu?.mainHealthConcern || concernPhrase}** (${symptomListText}${contextExtra ? '; ' + contextExtra : ''}): `;
    const historyAddition = historyContext?.hasRelevantHistory
      ? `\n• Relevant Medical History Considered: ${historyContext.relevantNotes.join(' ')}`
      : '';
    const evidenceSummary = evidence[0]
      ? `${reportedSummary}${evidence[0].content} [1]`
      : `${reportedSummary}${primary?.summary || 'These symptoms can have multiple possible non-serious or underlying causes, and a clinician can help evaluate them accurately.'}`;

    const tips = primary?.firstAidTips?.length
      ? [...primary.firstAidTips]
      : ['Rest the affected area, stay hydrated, and note changes in pain or function', 'Avoid self-medicating without checking allergies or chronic conditions', 'Share exact duration, triggers, and associated symptoms with a doctor'];

    if (historyContext?.safetyFlags?.length) {
      tips[tips.length - 1] = historyContext.safetyFlags[0];
    } else if (ctx.profileMeta.allergies) {
      tips[tips.length - 1] = `Profile Allergy Note: Avoid ${ctx.profileMeta.allergies} and verify any medication with a doctor or pharmacist.`;
    }

    const diffBullets = [
      `• Common possible explanations (not a diagnosis): ${commonCauses.length ? commonCauses.join('; ') : 'localized soft-tissue strain, overuse, or temporary inflammation'}${historyAddition}`,
      `• Requires medical evaluation: if symptoms persist, worsen, limit movement/daily tasks, or do not improve over a few days`,
      `• Emergency warning signs (call 112 / 108 or tap SOS): chest pain, trouble breathing, fainting, confusion, unilateral weakness/slurred speech, spreading warmth/pus, or uncontrolled bleeding`
    ];

    fallbackReply = [
      `---TRIAD START---`,
      `${riskEmoji} RISK LEVEL: ${riskLevel}`,
      `${evidenceSummary}`,
      diffBullets.join('\n'),
      ``,
      `💡 HEALTH TIPS:`,
      ...tips.slice(0, 3).map(t => `• ${t}`),
      ``,
      `⚡ URGENCY: ${riskLevel} — ${hasHighFlag ? `Prompt clinical evaluation recommended${primary?.recommendedTests?.length ? ' (clinician may consider: ' + primary.recommendedTests.slice(0, 3).join(', ') + ')' : ''}.` : 'Consult a qualified doctor if symptoms do not improve or worsen.'}`,
      `---TRIAD END---`,
      `⚠️ This is educational health information, not a confirmed medical diagnosis — please consult a qualified doctor.`
    ].join('\n');
  }

  const citations = validateCitations(rawCitations, evidence, nlu, intent, fallbackReply);

  return {
    agentName: 'Symptom Analysis Agent',
    evidence,
    citations,
    differentialMatches: matchedConditions.map(c => ({
      id: c.id,
      name: c.name,
      specialty: c.specialty,
      hospitalRecommendation: c.hospitalRecommendation,
      matchedSymptoms: c.matchedSymptoms,
      recommendedTests: c.recommendedTests
    })),
    recommendedTests: matchedConditions[0]?.recommendedTests || [],
    safetyDirectives: [
      'Never invent left/right laterality, unstated symptoms, or patient history.',
      'Never present a possible cause as a confirmed diagnosis.',
      'Clearly separate common causes, conditions needing medical evaluation, warning signs, and emergencies.',
      'Do NOT assign unvalidated numerical probabilities to diseases.'
    ],
    fallbackReply
  };
}

module.exports = { runSymptomAgent };
