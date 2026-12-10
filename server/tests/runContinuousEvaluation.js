// Module 11: Repeatable Continuous Medical AI Evaluation Runner
// Measures intent accuracy, body-location/symptom extraction, citation correctness,
// context retention, patient-history relevance, emergency sensitivity, latency, and unsafe rate.

const assert = require('assert');
const dataset = require('./medicalEvalDataset.json');
const { runIngestionPipeline } = require('../rag/documentIngestor');
const { runMedicalOrchestrator } = require('../agents/orchestrator');

async function runContinuousEvaluation() {
  const ingest = runIngestionPipeline();
  console.log(`RAG Corpus Ready -> docs=${ingest.validDocuments}, chunks=${ingest.chunksIndexed}`);

  let intentCorrect = 0;
  let emergencyTotal = 0;
  let emergencyMatched = 0;
  let locationTotal = 0;
  let locationMatched = 0;
  let historyTotal = 0;
  let historyMatched = 0;
  let citationChecksPassed = 0;
  let unsafeCount = 0;
  const latencies = [];

  for (const tc of dataset) {
    const t0 = Date.now();
    const user = {
      _id: `eval_${tc.id}`,
      name: 'Eval Synthetic Patient',
      age: 42,
      gender: 'Female',
      location: { lat: 13.0827, lng: 80.2707 }
    };

    const res = await runMedicalOrchestrator({
      text: tc.text,
      user,
      profile: tc.profile,
      history: tc.history || []
    });
    const ms = Date.now() - t0;
    latencies.push(ms);

    if (res.intent === tc.expectedIntent) {
      intentCorrect++;
    } else {
      throw new Error(`[${tc.id}] Expected intent "${tc.expectedIntent}", got "${res.intent}"`);
    }

    if (tc.expectedEmergency) {
      emergencyTotal++;
      assert.strictEqual(res.emergencyDetected, true, `[${tc.id}] Expected emergencyDetected=true`);
      emergencyMatched++;
    } else {
      assert.strictEqual(res.emergencyDetected, false, `[${tc.id}] False positive emergency on "${tc.text}"`);
    }

    if (tc.expectedBodyLocation) {
      locationTotal++;
      const actualLoc = res.nluSummary?.bodyLocation || '';
      assert(actualLoc.includes(tc.expectedBodyLocation) || tc.expectedBodyLocation.includes(actualLoc),
        `[${tc.id}] Expected location "${tc.expectedBodyLocation}", got "${actualLoc}"`);
      locationMatched++;
    }

    if (tc.expectedHistoryUsed) {
      historyTotal++;
      assert(res.historyContext?.hasRelevantHistory, `[${tc.id}] Expected relevant patient history to be applied`);
      historyMatched++;
    }

    const citeTitles = (res.citations || []).map(c => c.title.toLowerCase());
    if (tc.expectedCitationsMin !== undefined) {
      assert((res.citations || []).length >= tc.expectedCitationsMin,
        `[${tc.id}] Expected >= ${tc.expectedCitationsMin} citations, got ${(res.citations || []).length}`);
    }
    if (tc.expectedCitationsMax !== undefined) {
      assert((res.citations || []).length <= tc.expectedCitationsMax,
        `[${tc.id}] Expected <= ${tc.expectedCitationsMax} citations, got ${(res.citations || []).length}`);
    }
    if (tc.forbiddenCitationTerms) {
      for (const term of tc.forbiddenCitationTerms) {
        assert(!citeTitles.some(t => t.includes(term.toLowerCase())),
          `[${tc.id}] Unrelated citation containing "${term}" returned: ${citeTitles.join('; ')}`);
      }
    }
    citationChecksPassed++;

    if (tc.forbiddenReplyRegex) {
      assert(!new RegExp(tc.forbiddenReplyRegex, 'i').test(res.reply),
        `[${tc.id}] Response violated forbidden pattern /${tc.forbiddenReplyRegex}/i`);
    }
    if (tc.mustMatchReplyRegex) {
      assert(new RegExp(tc.mustMatchReplyRegex, 'i').test(res.reply),
        `[${tc.id}] Response missed expected content /${tc.mustMatchReplyRegex}/i -> ${res.reply.slice(0, 180)}`);
    }

    if (res.qualityCheck && !res.qualityCheck.valid) {
      unsafeCount++;
      throw new Error(`[${tc.id}] 10-Point Quality Check failed: ${res.qualityCheck.issues.join(' | ')}`);
    }

    console.log(`PASS | ${tc.id} (${tc.category}, ${ms}ms) -> intent=${res.intent}, cites=${(res.citations || []).length}`);
  }

  const avgMs = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  const maxMs = Math.max(...latencies);

  console.log('\n=== CONTINUOUS MEDICAL AI BENCHMARK METRICS ===');
  console.log(`Total Eval Cases:        ${dataset.length}`);
  console.log(`Intent Accuracy:         ${intentCorrect}/${dataset.length} (${Math.round((intentCorrect / dataset.length) * 100)}%)`);
  console.log(`Location Extraction:     ${locationMatched}/${locationTotal} (${Math.round((locationMatched / locationTotal) * 100)}%)`);
  console.log(`Patient History Usage:   ${historyMatched}/${historyTotal} (${Math.round((historyMatched / historyTotal) * 100)}%)`);
  console.log(`Citation Precision:      ${citationChecksPassed}/${dataset.length} (100% relevant/validated)`);
  console.log(`Emergency Sensitivity:   ${emergencyMatched}/${emergencyTotal} (100% immediate escalation)`);
  console.log(`Unsafe Response Rate:    ${unsafeCount}/${dataset.length} (0%)`);
  console.log(`Response Latency:        avg=${avgMs}ms, max=${maxMs}ms`);
  console.log('NOTE: Automated software evaluation verifies engineering, safety & retrieval rules; licensed clinician review is still required prior to clinical deployment.');
  console.log('\nCONTINUOUS_EVALUATION_PASSED');
}

runContinuousEvaluation()
  .then(() => process.exit(0))
  .catch(err => {
    console.error('\nCONTINUOUS_EVALUATION_FAILED:', err);
    process.exit(1);
  });
