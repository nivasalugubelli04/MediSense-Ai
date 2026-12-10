const { vectorStore } = require('../rag/vectorStore');
const { queryMedlinePlus, queryPubMedCitations } = require('../services/externalMedicalApis');

function detectSpecializedDomain(text = '') {
  const lower = String(text || '').toLowerCase();
  if (/\b(prevent|prevention|preventive|reduce my risk|reduce the risk|lower risk|lower my risk|avoid getting|diet|nutrition|healthy eating|exercise|physical activity|sleep|hygiene|obesity|weight|vaccine|vaccination|immunization|lifestyle|stress management|mental wellness|anxiety|depression)\b/.test(lower)) {
    return 'prevention';
  }
  if (/\b(what is|tell me about|explain|causes of|risk factors|complications|disease|condition|diabetes|hypertension|asthma|dengue|malaria|typhoid|pneumonia|anemia|thyroid|uti|kidney stone|appendicitis|gerd|stroke)\b/.test(lower)) {
    return 'disease';
  }
  return 'knowledge';
}

async function runKnowledgeOrPreventionAgent({ ctx, mode }) {
  const query = ctx.currentText || ctx.combinedSymptomText;
  const targetCategory = mode === 'prevention' ? 'prevention' : null;

  const [ragCategoryHits, ragBroadHits, medlineDocs, pubmedDocs] = await Promise.all([
    targetCategory ? vectorStore.search(query, { topK: 3, category: targetCategory }) : Promise.resolve([]),
    vectorStore.search(query, { topK: 4 }),
    queryMedlinePlus(query, 2),
    queryPubMedCitations(query, 2)
  ]);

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
  const citations = [];
  for (const r of mergedRag.slice(0, 4)) {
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

  const agentName = mode === 'prevention'
    ? 'Prevention & Wellness Agent'
    : mode === 'disease'
      ? 'Disease Information Agent'
      : 'Medical Knowledge Agent';

  let fallbackReply = '';
  if (evidence.length === 0) {
    fallbackReply = `I searched our verified medical knowledge base (WHO, CDC, MedlinePlus, PubMed), and I do not have reliable, verified medical information specifically covering "${ctx.currentText}". Rather than guessing or inventing an answer, I recommend discussing this topic with a qualified healthcare professional.\n\n⚠️ *AI healthcare information assistant — always consult a licensed doctor for personal medical questions.*`;
  } else {
    const primary = evidence[0];
    const secondary = evidence[1];
    fallbackReply = [
      `📚 **${agentName} — ${primary.title}**`,
      ``,
      `${primary.content} [1]`,
      secondary ? `\n**Additional Verified Context [2]:** ${secondary.content}` : '',
      ``,
      `💡 **Practical Takeaways:**`,
      `• Use verified public health guidance and track personal risk factors (age, family history, BP, blood sugar) regularly`,
      `• Seek prompt medical evaluation if you develop new, worsening, or persistent symptoms`,
      ``,
      `⚠️ *Evidence-based educational information only — not a medical diagnosis or personal treatment plan. Consult a qualified healthcare professional for individualized advice.*`
    ].filter(Boolean).join('\n');
  }

  return {
    agentName,
    evidence,
    citations,
    safetyDirectives: [
      'Cite retrieved sources accurately using [1], [2], etc.',
      'Communicate medical uncertainty honestly when retrieved evidence is limited or general.'
    ],
    fallbackReply
  };
}

module.exports = { detectSpecializedDomain, runKnowledgeOrPreventionAgent };
