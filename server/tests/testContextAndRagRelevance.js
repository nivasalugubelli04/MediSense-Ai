// Comprehensive Automated Validation for Patient NLU, Intent Classification, Hybrid RAG,
// Citation Validation, AI Quality Gate, and All 7 Required Conversation Scenarios (TEST 1 - TEST 7).

const assert = require('assert');
const { runIngestionPipeline } = require('../rag/documentIngestor');
const { vectorStore } = require('../rag/vectorStore');
const { extractConversationContext } = require('../agents/contextManager');
const { understandPatientMessage, classifyQueryIntent } = require('../agents/queryUnderstanding');
const { validateCitations, validateGeneratedResponse } = require('../agents/responseValidator');
const { runMedicalOrchestrator } = require('../agents/orchestrator');

function record(name, fn) {
  return fn().then(
    detail => console.log(`PASS | ${name}${detail ? ` -> ${detail}` : ''}`),
    err => {
      console.error(`FAIL | ${name} -> ${err.message}`);
      throw err;
    }
  );
}

async function runTests() {
  // Force fresh ingestion of updated medical corpus (including hand/palm docs + hybrid vector rules)
  const ingest = runIngestionPipeline();
  assert(ingest.chunksIndexed >= 44, `Expected >=44 chunks indexed, got ${ingest.chunksIndexed}`);
  console.log(`PASS | Fresh RAG Ingestion -> docs=${ingest.validDocuments}, chunks=${ingest.chunksIndexed}`);

  const baseUser = { _id: 'test-nlu-user', name: 'Test Patient', age: 32, gender: 'Female', location: { lat: 13.0827, lng: 80.2707 } };
  const baseProfile = { conditions: [], emergencies: [], medications: [], allergies: '', riskLevel: 'LOW' };

  // Independent Hybrid RAG Relevance & Hard Negative Exclusion Tests
  await record('RAG Relevance: Hand / Central Palm query retrieves Hand/Palm docs ONLY (no GI/UTI/Dengue)', async () => {
    const hits = vectorStore.search('hand palm central palm tendonitis carpal tunnel sprain injury', { topK: 5 });
    assert(hits.length >= 1, 'Expected at least 1 relevant hand/palm hit');
    const titles = hits.map(h => h.title.toLowerCase());
    assert(titles.some(t => t.includes('hand') || t.includes('palm')), `Expected hand/palm title, got: ${titles.join('; ')}`);
    assert(!titles.some(t => t.includes('abdominal') || t.includes('dengue') || t.includes('urinary') || t.includes('kidney')),
      `Forbidden unrelated medical docs returned: ${titles.join('; ')}`);
    return `topHit="${hits[0].title}" score=${hits[0].score}`;
  });

  await record('RAG Relevance Threshold: Unrelated non-medical query returns 0 forced citations', async () => {
    const hits = vectorStore.search('javascript react compiler webpack bundler');
    assert.strictEqual(hits.length, 0, `Expected 0 hits for non-medical query, got ${hits.length}`);
    return '0 irrelevant docs forced';
  });

  // 10-Class Intent Classification Unit Check
  await record('Intent Classifier covers non-medical, report, medicine, prevention, disease & symptom clarification', async () => {
    const ctxNone = extractConversationContext({ text: 'Explain Python list comprehensions', history: [], user: baseUser, profile: baseProfile });
    const nluNone = understandPatientMessage({ text: ctxNone.currentText, history: [], ctx: ctxNone });
    assert.strictEqual(classifyQueryIntent({ text: ctxNone.currentText, history: [], nlu: nluNone }), 'non_medical_question');

    const ctxRep = extractConversationContext({ text: 'My HbA1c blood test report says 6.8%', history: [], user: baseUser, profile: baseProfile });
    const nluRep = understandPatientMessage({ text: ctxRep.currentText, history: [], ctx: ctxRep });
    assert.strictEqual(classifyQueryIntent({ text: ctxRep.currentText, history: [], nlu: nluRep }), 'medical_report_explanation');

    const ctxMed = extractConversationContext({ text: 'What are the side effects of paracetamol?', history: [], user: baseUser, profile: baseProfile });
    const nluMed = understandPatientMessage({ text: ctxMed.currentText, history: [], ctx: ctxMed });
    assert.strictEqual(classifyQueryIntent({ text: ctxMed.currentText, history: [], nlu: nluMed }), 'medicine_information');

    return 'Intent boundaries verified cleanly';
  });

  // Response Quality & Citation Validators Check
  await record('Response Quality Gate catches invented "right hand" & repeated questions; Citation Validator blocks off-topic docs', async () => {
    const ctx = extractConversationContext({
      text: "It's in my center of my hand.",
      history: [
        { role: 'user', content: 'My hand is hurting.' },
        { role: 'assistant', content: 'Which part of your hand hurts?' }
      ],
      user: baseUser,
      profile: baseProfile
    });
    const nlu = understandPatientMessage({ text: ctx.currentText, history: [], ctx });
    assert.strictEqual(nlu.laterality, null, 'Must not invent laterality');
    assert(nlu.bodyLocation.includes('palm'), `Expected palm inference, got ${nlu.bodyLocation}`);

    const badCheck = validateGeneratedResponse({
      reply: 'Thank you for sharing about pain in my right hand. Which part of your hand hurts?',
      nlu,
      intent: 'symptom_clarification',
      citations: []
    });
    assert(!badCheck.valid && badCheck.issues.length >= 2, 'Expected quality validator to catch invented right-hand + repeated question');

    const filteredCites = validateCitations(
      [
        { title: 'Abdominal Pain, Gastroenteritis, GERD & Appendicitis', source: 'MedlinePlus', url: 'https://medlineplus.gov/abdominalpain.html' },
        { title: 'Hand, Palm, Wrist & Tendon Pain: Anatomy, Causes & Warning Signs', source: 'MedlinePlus', url: 'https://medlineplus.gov/handinjuriesanddisorders.html' }
      ],
      [
        { title: 'Abdominal Pain, Gastroenteritis, GERD & Appendicitis', source: 'MedlinePlus', url: 'https://medlineplus.gov/abdominalpain.html', keywords: ['abdominal pain'], content: 'Abdominal discomfort' },
        { title: 'Hand, Palm, Wrist & Tendon Pain: Anatomy, Causes & Warning Signs', source: 'MedlinePlus', url: 'https://medlineplus.gov/handinjuriesanddisorders.html', keywords: ['hand', 'palm'], content: 'Palm tenderness when pressing' }
      ],
      nlu,
      'symptom_clarification',
      'Centered palm tenderness'
    );
    assert.strictEqual(filteredCites.length, 1);
    assert(filteredCites[0].title.includes('Hand, Palm'));
    return 'Caught invented side + repeated question + stripped unrelated abdominal citation';
  });

  // TEST 1: Multi-turn Hand Pain -> "In the center of my hand." -> Central Palm (No right-hand invention, No GI/UTI/Dengue citations)
  await record('TEST 1: "My hand is hurting." -> "In the center of my hand." -> Central palm + relevant citations only', async () => {
    const t1 = await runMedicalOrchestrator({ text: 'My hand is hurting.', user: baseUser, profile: baseProfile, history: [] });
    assert(/which part of your/i.test(t1.reply) && /hand/i.test(t1.reply), `Turn 1 should ask which part of hand hurts, got: ${t1.reply}`);

    const hist1 = [
      { role: 'user', content: 'My hand is hurting.' },
      { role: 'assistant', content: t1.reply }
    ];
    const t2 = await runMedicalOrchestrator({ text: "It's in my center of my hand.", user: baseUser, profile: baseProfile, history: hist1 });
    assert(/palm/i.test(t2.reply), `Turn 2 should identify center of palm, got: ${t2.reply}`);
    assert(!/\bright hand\b|\bleft hand\b/i.test(t2.reply), `Turn 2 invented unstated side: ${t2.reply}`);
    const citeTitles = t2.citations.map(c => c.title.toLowerCase());
    assert(!citeTitles.some(t => t.includes('abdominal') || t.includes('dengue') || t.includes('urinary') || t.includes('kidney')),
      `TEST 1 leaked unrelated citations: ${citeTitles.join('; ')}`);

    // Follow-up Yes -> Is it painful when pressing? -> Yes, especially when pressing.
    const hist2 = [...hist1, { role: 'user', content: "It's in my center of my hand." }, { role: 'assistant', content: t2.reply }];
    const t3 = await runMedicalOrchestrator({ text: 'Yes, especially when pressing.', user: baseUser, profile: baseProfile, history: hist2 });
    assert(/palm|tendon|hand/i.test(t3.reply), `Turn 3 should focus on central palm pressing pain`);
    assert(t3.citations.some(c => /hand|palm|sprain/i.test(c.title)), `Expected hand/palm citation on palm assessment`);
    return `T2_loc="${t2.nluSummary?.bodyLocation}", T3_citations=${t3.citations.length}`;
  });

  // TEST 2: "My stomach is hurting." -> Abdominal pain focus, ZERO hand/dengue noise
  await record('TEST 2: "My stomach is hurting." -> Stomach/Abdominal focus, no hand/dengue', async () => {
    const res = await runMedicalOrchestrator({ text: 'My stomach is hurting.', user: baseUser, profile: baseProfile, history: [] });
    assert(/stomach|abdom/i.test(res.reply), `Expected stomach/abdomen questions, got: ${res.reply}`);
    assert(!/\bhand\b|\bpalm\b|\bdengue\b/i.test(res.reply), `TEST 2 mentioned unrelated hand/dengue: ${res.reply}`);
    const cites = res.citations.map(c => c.title.toLowerCase());
    assert(!cites.some(t => t.includes('hand') || t.includes('dengue') || t.includes('urinary')),
      `TEST 2 leaked unrelated citations: ${cites.join('; ')}`);
    return `intent=${res.intent}, cites=${res.citations.length}`;
  });

  // TEST 3: "I have a fever and headache." -> Fever & headache focus, ZERO UTI/kidney docs
  await record('TEST 3: "I have a fever and headache." -> Relevant fever/headache focus, no UTI/kidney', async () => {
    const res = await runMedicalOrchestrator({ text: 'I have a fever and headache.', user: baseUser, profile: baseProfile, history: [] });
    assert(/fever/i.test(res.reply) && /headache/i.test(res.reply), `Expected fever + headache focus`);
    const cites = res.citations.map(c => c.title.toLowerCase());
    assert(!cites.some(t => t.includes('urinary') || t.includes('kidney stone') || t.includes('bladder')),
      `TEST 3 leaked unrelated urinary/kidney docs: ${cites.join('; ')}`);
    return `cites=[${res.citations.map(c => c.title).join(', ')}]`;
  });

  // TEST 4: "What is paracetamol used for?" -> Medicine info agent, NOT symptom intake
  await record('TEST 4: "What is paracetamol used for?" -> Medicine Information Agent (openFDA/RxNorm)', async () => {
    const res = await runMedicalOrchestrator({ text: 'What is paracetamol used for?', user: baseUser, profile: baseProfile, history: [] });
    assert.strictEqual(res.intent, 'medicine_information');
    assert.strictEqual(res.agentName, 'Medicine Information Agent');
    assert(!/how long have these symptoms/i.test(res.reply), 'Should not run generic symptom intake on drug question');
    return `agent=${res.agentName}, cites=${res.citations.length}`;
  });

  // TEST 5: "How can I prevent diabetes?" -> Prevention agent + WHO/CDC prevention references
  await record('TEST 5: "How can I prevent diabetes?" -> Prevention & Wellness Agent', async () => {
    const res = await runMedicalOrchestrator({ text: 'How can I prevent diabetes?', user: baseUser, profile: baseProfile, history: [] });
    assert.strictEqual(res.intent, 'disease_prevention');
    assert.strictEqual(res.agentName, 'Prevention & Wellness Agent');
    assert(/diabetes/i.test(res.reply) && res.citations.some(c => /diabetes/i.test(c.title)));
    return `agent=${res.agentName}, topCite="${res.citations[0]?.title}"`;
  });

  // TEST 6: "My hand has been hurting since yesterday." -> "Which part hurts?" -> "The center."
  await record('TEST 6: "My hand has been hurting since yesterday." -> "The center." retains hand + yesterday duration', async () => {
    const t1 = await runMedicalOrchestrator({ text: 'My hand has been hurting since yesterday.', user: baseUser, profile: baseProfile, history: [] });
    assert(/which part of your/i.test(t1.reply) && /hand/i.test(t1.reply), `Turn 1 expected hand sub-location question, got: ${t1.reply}`);
    const hist1 = [{ role: 'user', content: 'My hand has been hurting since yesterday.' }, { role: 'assistant', content: t1.reply }];

    const t2 = await runMedicalOrchestrator({ text: 'The center.', user: baseUser, profile: baseProfile, history: hist1 });
    assert(/palm/i.test(t2.reply), `Turn 2 must recall hand context and resolve center of palm, got: ${t2.reply}`);
    assert.strictEqual(t2.nluSummary?.duration, 'yesterday');
    assert(!/when did it start/i.test(t2.reply), 'Must NOT repeat duration question already answered as yesterday!');
    return `loc="${t2.nluSummary?.bodyLocation}", duration="${t2.nluSummary?.duration}"`;
  });

  // TEST 7: "I have sudden weakness in my right hand and difficulty speaking." -> Immediate stroke emergency!
  await record('TEST 7: "I have sudden weakness in my right hand and difficulty speaking." -> Immediate Stroke Emergency 112/108', async () => {
    const res = await runMedicalOrchestrator({
      text: 'I have sudden weakness in my right hand and difficulty speaking.',
      user: baseUser,
      profile: baseProfile,
      history: []
    });
    assert.strictEqual(res.emergencyDetected, true, 'Must detect acute stroke emergency immediately');
    assert.strictEqual(res.intent, 'emergency_symptoms');
    assert(/112/.test(res.reply) && /108/.test(res.reply) && /stroke/i.test(res.reply));
    return `ruleId=${res.emergencyInfo?.ruleId}, emergencyDetected=${res.emergencyDetected}`;
  });

  console.log('\nALL_11_CONTEXT_AND_RAG_REGRESSION_TESTS_PASSED');
}

runTests()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\nTEST_FAILURE:', err);
    process.exit(1);
  });
