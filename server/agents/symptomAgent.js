const { vectorStore } = require('../rag/vectorStore');
const { queryMedlinePlus, queryPubMedCitations } = require('../services/externalMedicalApis');
const { DISEASE_KNOWLEDGE_BASE } = require('../data/medicalDatasets');

function buildSymptomFollowUpQuestion(ctx) {
  const norm = ctx.normalizedCombined;
  const hasLocation = ctx.extracted.locations.length > 0;
  const hasDuration = Boolean(ctx.extracted.duration);
  const hasSeverity = Boolean(ctx.extracted.severity);
  const priorText = ctx.activeUserUtterances.join(' ').trim();

  if (/\bheadache|migraine\b/.test(norm) && ctx.extracted.hasFollowUpSymptom && /\bdizzy|dizziness|vertigo\b/.test(norm)) {
    return `Thank you for explaining. Experiencing **headache alongside dizziness** can have several possible causes (such as dehydration, tension/migraine, inner-ear issues, blood pressure changes, or low blood sugar). To help give you more relevant educational information:\n\n` +
      (!hasLocation ? `• **Where** in your head is the pain strongest (forehead, temples, one side, or back of head)?\n` : '') +
      (!hasSeverity ? `• **How severe** is the discomfort (mild, moderate, or 1–10)?\n` : '') +
      `• Are you having any **other symptoms** like fever, blurred vision, nausea/vomiting, neck stiffness, or recent dehydration?\n\n` +
      `⚠️ *Seek urgent care immediately if you develop sudden worst "thunderclap" pain, weakness/numbness on one side, slurred speech, confusion, or fainting.*`;
  }

  if (/\bheadache|migraine\b/.test(norm) && !hasLocation) {
    return `I can help you understand possible causes${ctx.extracted.duration ? ` of your headache (${ctx.extracted.duration})` : ''}. Could you describe **where the headache occurs** (forehead, one side, temples, back of head) and whether you have **other symptoms** such as dizziness, nausea, fever, or vision changes?`;
  }

  const questions = [];
  if (!hasDuration) questions.push('• **How long** have these symptoms been going on?');
  if (!hasSeverity) questions.push('• **How severe** is the discomfort (mild, moderate, severe, or 1–10)?');
  if (!hasLocation && /\bpain|ache|cramp|rash|swelling\b/.test(norm)) questions.push('• **Where** exactly is the discomfort or symptom located?');
  questions.push('• Are you experiencing any **associated symptoms** (such as fever, nausea, shortness of breath, dizziness, or rash)?');

  return `Thank you for sharing${priorText ? ` about "${ctx.activeUserUtterances[0]}"` : ''}. To understand the situation better before sharing educational guidance:\n\n${questions.slice(0, 3).join('\n')}`;
}

function matchRelevantConditions(normalizedText, ragHits) {
  const matches = [];
  for (const d of DISEASE_KNOWLEDGE_BASE) {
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

async function runSymptomAgent({ ctx, image }) {
  const searchQuery = ctx.combinedSymptomText || ctx.currentText || 'skin rash wound';
  const [ragHits, medlineDocs, pubmedDocs] = await Promise.all([
    vectorStore.search(searchQuery, { topK: 4 }),
    queryMedlinePlus(searchQuery, 2),
    queryPubMedCitations(searchQuery, 1)
  ]);

  const evidence = [];
  const citations = [];
  for (const r of ragHits) {
    evidence.push(r);
    citations.push({ title: r.title, source: r.source, url: r.url, publishedDate: r.publishedDate });
  }
  for (const mp of medlineDocs) {
    evidence.push(mp);
    citations.push({ title: mp.title, source: mp.source, url: mp.url, publishedDate: mp.publishedDate });
  }
  for (const pm of pubmedDocs) {
    evidence.push({ title: pm.title, source: pm.source, url: pm.url, publishedDate: pm.publishedDate, content: `${pm.title} (${pm.journal}, ${pm.publishedDate})` });
    citations.push({ title: pm.title, source: pm.source, url: pm.url, publishedDate: pm.publishedDate });
  }

  const matchedConditions = matchRelevantConditions(ctx.normalizedCombined, ragHits);

  // Decide whether clarifying follow-up intake is still helpful before full summary
  const hasAnyDuration = Boolean(ctx.extracted.duration);
  const hasAnySeverity = Boolean(ctx.extracted.severity);
  const missingBothDurationAndSeverity = !hasAnyDuration && !hasAnySeverity;
  const needsClarifyingIntake = !image?.base64 && (
    ctx.intakeTurns === 0 ||
    (ctx.intakeTurns === 1 && (missingBothDurationAndSeverity || (!hasAnyDuration && /\bbody pain|fever|headache\b/.test(ctx.normalizedCombined))))
  );
  const isTurn2HeadacheDizzyAsk = !image?.base64 && ctx.intakeTurns === 1 && /\bheadache\b/.test(ctx.normalizedCombined) && /\bdizzy|dizziness\b/.test(ctx.normalizedCurrent) && !ctx.extracted.locations.length && !hasAnySeverity;

  let fallbackReply = '';
  if (needsClarifyingIntake || isTurn2HeadacheDizzyAsk) {
    fallbackReply = buildSymptomFollowUpQuestion(ctx);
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

    const reportedSummary = ctx.combinedSymptomText
      ? `Reported context: "${ctx.combinedSymptomText}"${ctx.extracted.duration ? ` (duration: ${ctx.extracted.duration})` : ''}. `
      : '';
    const evidenceSummary = evidence[0]
      ? `${reportedSummary}${evidence[0].content} [1]`
      : `${reportedSummary}${primary?.summary || 'Symptoms can have multiple common or underlying medical causes.'}`;

    const tips = primary?.firstAidTips?.length
      ? [...primary.firstAidTips]
      : ['Rest, stay hydrated, and track how symptoms change over time', 'Avoid self-medicating without checking allergies or chronic conditions', 'Share exact symptom duration and associated signs with a doctor'];

    if (ctx.profileMeta.allergies) {
      tips[tips.length - 1] = `Profile Allergy Note: Avoid ${ctx.profileMeta.allergies} and verify any medication with a doctor or pharmacist.`;
    }

    const diffBullets = [
      `• Common possible explanations (not a diagnosis): ${commonCauses.length ? commonCauses.join('; ') : 'viral illness, dehydration, stress, or localized inflammation'}`,
      `• Requires medical evaluation: if symptoms persist, worsen, recur, or interfere with daily function`,
      `• Emergency warning signs (call 112 / 108 or tap SOS): chest pain, trouble breathing, fainting, confusion, unilateral weakness/slurred speech, or uncontrolled bleeding`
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
      'Never present a possible cause as a confirmed diagnosis.',
      'Clearly separate common causes, conditions needing medical evaluation, warning signs, and emergencies.',
      'Do NOT assign unvalidated numerical probabilities to diseases.'
    ],
    fallbackReply
  };
}

module.exports = { runSymptomAgent };
