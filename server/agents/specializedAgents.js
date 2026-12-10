const { vectorStore } = require('../rag/vectorStore');
const { queryMedlinePlus, queryPubMedCitations } = require('../services/externalMedicalApis');
const { filterRelevantExternalDocs, validateCitations } = require('./responseValidator');

function detectSpecializedDomain(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/\b(first aid|minor burn|minor cut|nosebleed|choking steps|sprain care|fainting first aid|cpr steps)\b/.test(lower)) {
    return 'first_aid';
  }
  if (/\b(prevent|prevention|preventive|screening|mammogram|pap smear|colonoscopy|reduce my risk|reduce the risk|lower risk|lower my risk|avoid getting|diet|nutrition|healthy eating|exercise|physical activity|sleep|hygiene|obesity|weight|vaccine|vaccination|immunization|lifestyle|stress management|mental wellness|anxiety|depression)\b/.test(lower)) {
    return 'prevention';
  }
  if (/\b(lab report|blood test|cbc|hba1c|a1c|cholesterol|lipid profile|creatinine|bilirubin|sgot|sgpt|tsh|platelet|hemoglobin|ecg|mri|ct scan|x-ray|report says|test result|normal range)\b/.test(lower)) {
    return 'report';
  }
  if (/\b(what is|what are|tell me about|explain|difference between|causes of|risk factors|complications|disease|condition|diabetes|hypertension|asthma|dengue|malaria|typhoid|pneumonia|anemia|thyroid|uti|kidney stone|appendicitis|gerd|stroke|guillain|pregnancy|preeclampsia)\b/.test(lower)) {
    return 'disease';
  }
  return 'knowledge';
}

function isSimpleFactualQuestion(text = '') {
  const clean = String(text || '').trim();
  return clean.split(/\s+/).length <= 8 && /^(what is|what are|define|meaning of)\b/i.test(clean);
}

async function runKnowledgeOrPreventionAgent({ ctx, nlu, historyContext, intent = 'general_healthcare_question', mode }) {
  if (intent === 'non_medical_question') {
    return {
      agentName: 'Medical Scope Assistant',
      evidence: [],
      citations: [],
      safetyDirectives: [
        'Politely clarify that MediSense AI is dedicated exclusively to healthcare, symptoms, diseases, medicines, lab reports, first aid, preventive care, and emergencies.'
      ],
      fallbackReply: `I am **MediSense AI**, a healthcare information assistant focused on symptoms, medical conditions, medicines, lab reports, first aid, preventive care, and emergencies. Your message does not appear to be a medical or health question.\n\nIf you have a symptom, medicine, or health topic you would like help understanding, please feel free to ask!`
    };
  }

  const query = nlu?.focusedSearchQuery || ctx.currentText || ctx.combinedSymptomText;
  const targetCategory = mode === 'prevention'
    ? 'prevention'
    : mode === 'first_aid'
      ? 'first_aid'
      : mode === 'report'
        ? 'diagnostic_reports'
        : null;

  const [ragCategoryHits, ragBroadHits, rawMedlineDocs, rawPubmedDocs] = await Promise.all([
    targetCategory ? vectorStore.search(query, { topK: 3, category: targetCategory }) : Promise.resolve([]),
    vectorStore.search(query, { topK: 4 }),
    queryMedlinePlus(query, 2),
    queryPubMedCitations(query, 2)
  ]);

  const medlineDocs = filterRelevantExternalDocs(rawMedlineDocs, nlu, intent);
  const pubmedDocs = filterRelevantExternalDocs(rawPubmedDocs, nlu, intent);

  const mergedRag = [];
  const seenIds = new Set();
  for (const h of [...ragBroadHits, ...ragCategoryHits]) {
    if (!seenIds.has(h.id)) {
      seenIds.add(h.id);
      mergedRag.push(h);
    }
  }
  mergedRag.sort((a, b) => (b.score || 0) - (a.score || 0));

  const evidence = [];
  const rawCitations = [];
  for (const r of mergedRag.slice(0, 4)) {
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

  const agentName = mode === 'prevention'
    ? 'Prevention & Wellness Agent'
    : mode === 'disease'
      ? 'Disease Information Agent'
      : mode === 'report'
        ? 'Medical Report Explanation Agent'
        : mode === 'first_aid'
          ? 'First Aid Information Agent'
          : 'Medical Knowledge Retrieval Agent';

  let fallbackReply = '';
  if (evidence.length === 0) {
    fallbackReply = `I searched our verified medical knowledge base (WHO, CDC, MedlinePlus, PubMed), and I do not have reliable, verified medical information specifically covering "${ctx.currentText}". Rather than guessing or citing unrelated topics, I recommend discussing this question with a qualified healthcare professional.\n\n⚠️ *AI healthcare information assistant — always consult a licensed doctor for personal medical questions.*`;
  } else {
    const primary = evidence[0];
    const secondary = evidence[1];
    const simpleMode = isSimpleFactualQuestion(ctx.currentText) && !historyContext?.hasRelevantHistory;

    const historySection = historyContext?.hasRelevantHistory
      ? `\n\n🩺 **Relevant Profile Context Considered:** ${historyContext.relevantNotes.join(' ')}`
      : '';

    if (simpleMode) {
      fallbackReply = [
        `📚 **${agentName} — ${primary.title}**`,
        ``,
        `${primary.content} [1]${secondary ? `\n\n**Related Context [2]:** ${secondary.content}` : ''}`,
        ``,
        `⚠️ *Educational information only — consult a qualified healthcare professional for personalized medical advice.*`
      ].join('\n');
    } else {
      fallbackReply = [
        `📚 **${agentName} — ${primary.title}**`,
        ``,
        `${primary.content} [1]`,
        secondary ? `\n**Additional Verified Context [2]:** ${secondary.content}` : '',
        historySection,
        ``,
        `💡 **Key Guidance:**`,
        mode === 'report'
          ? `• Compare lab numbers against your laboratory’s exact reference interval and review them together with your clinical history with your ordering doctor`
          : mode === 'first_aid'
            ? `• Apply safe basic first aid steps cleanly; trigger emergency 112 / 108 immediately if bleeding will not stop, breathing is compromised, or consciousness changes`
            : `• Follow verified evidence-based guidance and seek clinical evaluation for persistent, worsening, or red-flag symptoms`,
        ``,
        `⚠️ *Evidence-based educational information only — not a medical diagnosis or personal treatment plan. Always consult a qualified healthcare professional.*`
      ].filter(Boolean).join('\n');
    }
  }

  const citations = validateCitations(rawCitations, evidence, nlu, intent, fallbackReply);

  return {
    agentName,
    evidence,
    citations,
    safetyDirectives: [
      'Adapt depth concisely for simple questions vs structured guidance for complex queries.',
      'Cite retrieved sources accurately using [1], [2], etc.',
      'Only display citations that genuinely support the retrieved evidence and match the user question.',
      'Communicate medical uncertainty honestly when retrieved evidence is limited or unavailable.'
    ],
    fallbackReply
  };
}

module.exports = { detectSpecializedDomain, runKnowledgeOrPreventionAgent };
