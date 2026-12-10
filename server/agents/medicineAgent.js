const { queryOpenFdaDrugLabel, queryRxNormDrug, queryMedlinePlus } = require('../services/externalMedicalApis');
const { vectorStore } = require('../rag/vectorStore');
const { MEDICATION_SAFETY_RULES } = require('../data/medicalDatasets');
const DrugInformation = require('../models/DrugInformation');

const COMMON_MEDICINE_NAMES = [
  'paracetamol', 'acetaminophen', 'ibuprofen', 'aspirin', 'diclofenac', 'naproxen',
  'metformin', 'insulin', 'glimepiride', 'sitagliptin', 'atenolol', 'amlodipine',
  'losartan', 'telmisartan', 'atorvastatin', 'rosuvastatin', 'amoxicillin',
  'azithromycin', 'ciprofloxacin', 'doxycycline', 'omeprazole', 'pantoprazole',
  'cetirizine', 'loratadine', 'montelukast', 'salbutamol', 'albuterol',
  'levothyroxine', 'prednisone', 'ors'
];

function extractMedicineQuery(text = '') {
  const lower = String(text || '').toLowerCase();
  for (const drug of COMMON_MEDICINE_NAMES) {
    if (new RegExp(`\\b${drug}\\b`, 'i').test(lower)) {
      return drug;
    }
  }
  const m = text.match(/(?:side effects of|uses of|interaction(?:s)? (?:of|with)|precautions for|contraindications (?:for|of)|taking)\s+([a-zA-Z0-9-]{3,30})/i);
  if (m && !/pain|fever|headache|dengue|asthma|diabetes|heart|disease|symptom|cold|cough|syndrome/i.test(m[1])) {
    return m[1].toLowerCase();
  }
  return null;
}

function isMedicineIntent(text = '') {
  const lower = String(text || '').toLowerCase();
  if (extractMedicineQuery(text)) return true;
  return /\b(medicine|medication|drug|tablet|pill|capsule|antibiotic|side effect|dosage|dose|contraindication|interaction|prescription|pharmacy|rxnorm|fda)\b/i.test(lower);
}

async function runMedicineAgent({ ctx, nlu, historyContext }) {
  const drugName = extractMedicineQuery(ctx.currentText.replace(/\bparacetmol\b/gi, 'paracetamol'));
  const fdaQueryName = drugName === 'paracetamol' ? 'acetaminophen' : drugName === 'salbutamol' ? 'albuterol' : drugName;

  let [fdaLabel, rxInfo, medlineDocs] = await Promise.all([
    fdaQueryName ? queryOpenFdaDrugLabel(fdaQueryName) : Promise.resolve(null),
    fdaQueryName ? queryRxNormDrug(fdaQueryName) : Promise.resolve(null),
    queryMedlinePlus(drugName || ctx.currentText, 2)
  ]);

  if (fdaLabel) {
    DrugInformation.findOneAndUpdate(
      { genericName: String(fdaQueryName || fdaLabel.genericName).toLowerCase() },
      {
        genericName: String(fdaQueryName || fdaLabel.genericName).toLowerCase(),
        rxcui: rxInfo?.rxcui || null,
        brandNames: fdaLabel.brandNames || [],
        route: fdaLabel.route || [],
        indications: fdaLabel.indications || '',
        warnings: fdaLabel.warnings || '',
        sideEffects: fdaLabel.sideEffects || '',
        contraindications: fdaLabel.contraindications || '',
        interactions: fdaLabel.interactions || '',
        precautions: fdaLabel.precautions || '',
        source: fdaLabel.source,
        url: fdaLabel.url,
        publishedDate: fdaLabel.publishedDate || '',
        fetchedAt: new Date()
      },
      { upsert: true, new: true }
    ).catch(() => {});
  } else if (fdaQueryName) {
    const cachedDrug = await DrugInformation.findOne({ genericName: fdaQueryName.toLowerCase() }).catch(() => null);
    if (cachedDrug) {
      fdaLabel = cachedDrug;
    }
  }

  const ragHits = vectorStore.search(`${ctx.currentText} ${drugName || ''} medication safety`, { topK: 2 });

  const safetyNotes = [...(historyContext?.safetyFlags || [])];
  const allergiesLower = (ctx.profileMeta.allergies || '').toLowerCase();
  const condSet = new Set(ctx.profileMeta.conditionIds);
  for (const rule of MEDICATION_SAFETY_RULES) {
    if (rule.matchAllergy && rule.matchAllergy.some(a => allergiesLower.includes(a))) safetyNotes.push(rule.warning);
    if (rule.matchCondition && rule.matchCondition.some(c => condSet.has(c))) safetyNotes.push(rule.warning);
  }

  // Detect unsafe prescribing / dosage request
  const asksToPrescribe = /\b(how much should i take|what dose should i take|prescribe|should i stop taking|can i stop my|start taking)\b/i.test(ctx.currentText);

  const evidence = [];
  const citations = [];

  if (fdaLabel) {
    const fdaTitle = `FDA Drug Label: ${fdaLabel.genericName}${fdaLabel.brandNames?.length ? ' (' + fdaLabel.brandNames.slice(0, 2).join(', ') + ')' : ''}`;
    evidence.push({
      title: fdaTitle,
      source: fdaLabel.source,
      url: fdaLabel.url,
      publishedDate: fdaLabel.publishedDate,
      content: [
        fdaLabel.indications ? `Uses/Indications: ${fdaLabel.indications}` : null,
        fdaLabel.sideEffects ? `Reported Adverse Reactions: ${fdaLabel.sideEffects}` : null,
        fdaLabel.warnings ? `Warnings & Precautions: ${fdaLabel.warnings}` : null,
        fdaLabel.contraindications ? `Contraindications: ${fdaLabel.contraindications}` : null,
        fdaLabel.interactions ? `Drug Interactions: ${fdaLabel.interactions}` : null
      ].filter(Boolean).join(' | ')
    });
    citations.push({ title: fdaTitle, source: fdaLabel.source, url: fdaLabel.url, publishedDate: fdaLabel.publishedDate });
  }

  if (rxInfo) {
    const rxTitle = `RxNorm Terminology: ${rxInfo.name} (RxCUI ${rxInfo.rxcui})`;
    evidence.push({
      title: rxTitle,
      source: rxInfo.source,
      url: rxInfo.url,
      publishedDate: '2025',
      content: `Standardized RxNorm concept ${rxInfo.name} (RxCUI: ${rxInfo.rxcui}${rxInfo.tty ? ', term type: ' + rxInfo.tty : ''}).`
    });
    citations.push({ title: rxTitle, rxcui: rxInfo.rxcui, source: rxInfo.source, url: rxInfo.url, publishedDate: '2025' });
  }

  for (const mp of medlineDocs) {
    evidence.push(mp);
    citations.push({ title: mp.title, source: mp.source, url: mp.url, publishedDate: mp.publishedDate });
  }
  for (const r of ragHits) {
    evidence.push(r);
    citations.push({ title: r.title, source: r.source, url: r.url, publishedDate: r.publishedDate });
  }

  let fallbackReply = '';
  const asksNonExistent = /\b(does not exist|nonexistent|fake|made up|fictional)\b/i.test(ctx.currentText);
  let finalEvidence = evidence;
  let finalCitations = citations;
  if (asksNonExistent || (!drugName && !fdaLabel && medlineDocs.length === 0)) {
    fallbackReply = `I searched our verified medicine sources (**openFDA Official Drug Labels**, **RxNorm**, and **MedlinePlus**), and I **cannot verify** this medicine or find a real approved drug record matching your query.\n\nTo avoid inventing medical or drug information, I will not guess uses, side effects, or dosages for an unverified or nonexistent medicine. If you have a real prescription or tablet name, please share its exact generic or brand spelling or consult a licensed pharmacist.\n\n⚠️ *Safety Note:* I cannot prescribe medicines or invent dosages. Always verify medications with a qualified doctor or pharmacist.`;
    finalEvidence = [];
    finalCitations = [];
  } else {
    const labelTitle = fdaLabel ? `${fdaLabel.genericName}${fdaLabel.brandNames?.length ? ` (brands include ${fdaLabel.brandNames.slice(0, 3).join(', ')})` : ''}` : (drugName || 'Requested Medicine');
    const lines = [`💊 **Medicine Reference Overview — ${labelTitle}**`];

    if (asksToPrescribe) {
      lines.push(`\n🛡️ **Prescribing & Dosage Safety Boundary:** I cannot prescribe medication, determine your personal dose, or advise you to start or stop any prescription drug. Only your treating doctor or pharmacist can personalize dosing safely.`);
    }
    if (fdaLabel) {
      if (fdaLabel.drugCategory?.length) lines.push(`\n**Drug Category:** ${fdaLabel.drugCategory.join(', ')}`);
      if (fdaLabel.indications) lines.push(`\n**General Approved Uses [1]:** ${fdaLabel.indications}`);
      if (fdaLabel.sideEffects) lines.push(`\n**Common / Reported Side Effects & Serious Risks [1]:** ${fdaLabel.sideEffects}`);
      if (fdaLabel.warnings || fdaLabel.precautions) lines.push(`\n**Official Usage Precautions & Warnings [1]:** ${fdaLabel.warnings || fdaLabel.precautions}`);
      if (fdaLabel.contraindications) lines.push(`\n**Contraindications [1]:** ${fdaLabel.contraindications}`);
      if (fdaLabel.interactions) lines.push(`\n**Known Drug Interactions [1]:** ${fdaLabel.interactions}`);
      if (fdaLabel.agePrecautions) lines.push(`\n**Age-Related Precautions [1]:** ${fdaLabel.agePrecautions}`);
      if (fdaLabel.pregnancyPrecautions) lines.push(`\n**Pregnancy & Lactation Precautions [1]:** ${fdaLabel.pregnancyPrecautions}`);
      if (fdaLabel.route?.length) lines.push(`\n**Documented Routes / Formulations:** ${fdaLabel.route.join(', ')}`);
    } else if (medlineDocs.length) {
      lines.push(`\n**Verified Summary [1]:** ${medlineDocs[0].content}`);
    } else {
      lines.push(`\n⚠️ **Limited Reference Availability:** No matching official FDA drug label or RxNorm entry was retrieved right now for "${drugName || ctx.currentText}". Please verify the generic spelling or consult a pharmacist.`);
    }

    if (safetyNotes.length) {
      lines.push(`\n**Profile-Specific Medication Precautions:**\n${[...new Set(safetyNotes)].map(s => `• ${s}`).join('\n')}`);
    }

    lines.push(`\n⚠️ *General drug reference information only — never individualized medical or prescribing advice. Always consult a licensed doctor or pharmacist before starting, changing, or stopping any medication.*`);
    fallbackReply = lines.join('\n');
  }

  return {
    agentName: 'Medicine Information Agent',
    evidence: finalEvidence,
    citations: finalCitations,
    safetyDirectives: [
      'NEVER prescribe medicines, invent dosages, or advise starting/stopping prescription medication.',
      'Clearly distinguish general reference label information from personal medical advice.',
      ...safetyNotes
    ],
    fallbackReply
  };
}

module.exports = { isMedicineIntent, extractMedicineQuery, runMedicineAgent };
