const { ensureRagIndexInitialized } = require('../rag/documentIngestor');
const { vectorStore } = require('../rag/vectorStore');
const { extractConversationContext } = require('./contextManager');
const { understandPatientMessage, classifyQueryIntent } = require('./queryUnderstanding');
const { detectEmergency } = require('./emergencyAgent');
const { runMedicineAgent } = require('./medicineAgent');
const { runSymptomAgent } = require('./symptomAgent');
const { runKnowledgeOrPreventionAgent, detectSpecializedDomain } = require('./specializedAgents');
const { runHistoryContextAgent } = require('./historyContextAgent');
const { validateCitations, validateGeneratedResponse } = require('./responseValidator');
const { buildGroundedSystemPrompt, callConfiguredLlm, getLlmPublicStatus } = require('../services/llmService');

async function streamText(fullText, onChunk, delayMs = 10) {
  if (typeof onChunk !== 'function') return;
  const words = String(fullText || '').split(/(\s+)/);
  let acc = '';
  for (let i = 0; i < words.length; i++) {
    acc += words[i];
    if (i % 4 === 0 || i === words.length - 1) {
      onChunk(words[i], acc);
      if (delayMs > 0 && i < words.length - 1) {
        await new Promise(r => setTimeout(r, delayMs));
      }
    }
  }
}

function getKnowledgeSystemStats() {
  ensureRagIndexInitialized();
  return {
    rag: vectorStore.getStats(),
    llm: getLlmPublicStatus(),
    externalApis: ['MedlinePlus (NIH/NLM)', 'openFDA Drug Labels', 'RxNorm (NIH/NLM)', 'PubMed E-utilities (NCBI)']
  };
}

async function runMedicalOrchestrator({ text, image, user, profile, history = [], language = 'en-IN', onStep, onChunk }) {
  const emitStep = (step, label, detail) => {
    if (typeof onStep === 'function') onStep({ step, label, detail });
  };

  ensureRagIndexInitialized();

  // Step 1 & 2: Conversation Context Extraction + Patient Query Understanding (NLU)
  const ctx = extractConversationContext({ text, history, user, profile, language });
  const nlu = understandPatientMessage({ text, history, ctx });
  emitStep(
    1,
    'Query Understanding & Context',
    `Concern: ${nlu.mainHealthConcern}${nlu.bodyLocation ? ` | Location: ${nlu.bodyLocation}` : ''}${ctx.activeUserUtterances.length ? ` | Thread: ${ctx.activeUserUtterances.length} prior turn(s)` : ''}`
  );

  // Step 5 (Safety First): Immediate Emergency Detection before general triage or LLM delay
  const emergency = detectEmergency(ctx, user?.location);
  if (emergency.isEmergency) {
    const validatedEmergencyCitations = validateCitations(emergency.citations, emergency.citations, nlu, 'emergency_symptoms', emergency.reply);
    emitStep(2, 'Emergency Detection Agent', `CRITICAL trigger matched: ${emergency.title} (112 / 108 / SOS ready)`);
    await streamText(emergency.reply, onChunk, 8);
    return {
      reply: emergency.reply,
      engine: 'emergency-detection-agent',
      agentName: 'Emergency Detection Agent',
      intent: 'emergency_symptoms',
      nluSummary: {
        mainHealthConcern: nlu.mainHealthConcern,
        symptoms: nlu.symptoms,
        bodyLocation: nlu.bodyLocation,
        laterality: nlu.laterality,
        duration: nlu.duration
      },
      emergencyDetected: true,
      emergencyInfo: {
        ruleId: emergency.ruleId,
        title: emergency.title,
        nearestHospital: emergency.nearestHospital,
        emergencyNumbers: emergency.emergencyNumbers,
        sosActionAvailable: true
      },
      citations: validatedEmergencyCitations,
      llmStatus: getLlmPublicStatus(),
      mlPrediction: {
        category: 'emergency_escalation',
        agentName: 'Emergency Detection Agent',
        intent: 'emergency_symptoms',
        emergencyDetected: true,
        emergencyNumbers: emergency.emergencyNumbers,
        nearestHospital: emergency.nearestHospital,
        citations: validatedEmergencyCitations
      }
    };
  }

  // Step 2 & 3: Intent Classification, Medical History Context Agent & Specialized Agent Routing
  const intent = classifyQueryIntent({ text, history, nlu, image, isEmergency: false });
  const historyContext = runHistoryContextAgent({ user, profile, nlu, intent });
  let agentResult;

  if (intent === 'medicine_information') {
    emitStep(2, `Intent: ${intent}`, 'Routing to Medicine Information Agent (openFDA + RxNorm + MedlinePlus)');
    agentResult = await runMedicineAgent({ ctx, nlu, historyContext, intent });
  } else if (intent === 'symptom_description' || intent === 'symptom_clarification') {
    emitStep(2, `Intent: ${intent}`, 'Routing to Symptom Analysis Agent (NLU + History Context + Hybrid RAG)');
    agentResult = await runSymptomAgent({ ctx, nlu, historyContext, intent, image });
  } else if (intent === 'non_medical_question') {
    emitStep(2, `Intent: ${intent}`, 'Politely explaining healthcare scope without irrelevant medical lookup');
    agentResult = await runKnowledgeOrPreventionAgent({ ctx, nlu, historyContext, intent, mode: 'scope' });
  } else {
    const domain = intent === 'disease_prevention'
      ? 'prevention'
      : intent === 'medical_report_explanation'
        ? 'report'
        : intent === 'first_aid_guidance'
          ? 'first_aid'
          : intent === 'disease_information'
            ? 'disease'
            : detectSpecializedDomain(ctx.currentText);
    const routeName = domain === 'prevention'
      ? 'Prevention & Wellness Agent'
      : domain === 'disease'
        ? 'Disease Information Agent'
        : domain === 'report'
          ? 'Medical Report Explanation Agent'
          : domain === 'first_aid'
            ? 'First Aid Information Agent'
            : 'Medical Knowledge Retrieval Agent';
    emitStep(2, `Intent: ${intent}`, `Routing to ${routeName} (Hybrid RAG + WHO/CDC/NIH/PubMed)`);
    agentResult = await runKnowledgeOrPreventionAgent({ ctx, nlu, historyContext, intent, mode: domain });
  }

  // Step 6 & 8: Retrieval & Citation Validation BEFORE Response Generation
  const preValidatedCitations = validateCitations(
    agentResult.citations || [],
    agentResult.evidence || [],
    nlu,
    intent,
    agentResult.fallbackReply
  );

  emitStep(
    3,
    'Hybrid Medical RAG & Citation Check',
    `Retrieved ${agentResult.evidence.length} evidence snippet(s) | ${preValidatedCitations.length} relevance-verified citation(s)`
  );

  const safetyAlerts = [...(historyContext?.safetyFlags || [])];
  if (ctx.profileMeta.allergies && !safetyAlerts.some(s => s.includes(ctx.profileMeta.allergies))) {
    safetyAlerts.push(`Recorded patient allergy: ${ctx.profileMeta.allergies}`);
  }
  emitStep(4, 'Medical History & 10-Point Safety Gate', agentResult.safetyDirectives?.[0] || 'Evidence, patient context & disclaimer guardrails verified');

  // Step 7 & 8: LLM Synthesis + Bounded 1x Quality Validation Gate
  let finalReply = agentResult.fallbackReply;
  let engine = 'rag-evidence-retrieval-fallback';
  let llmError = null;
  let qualityReport = { valid: true, passedChecks: 10, totalChecks: 10, issues: [] };
  const llmStatus = getLlmPublicStatus();

  if (llmStatus.configured && intent !== 'non_medical_question') {
    const convoMessages = [...(history || []).slice(-10), { role: 'user', content: ctx.currentText || 'Image attached' }];
    const basePrompt = buildGroundedSystemPrompt({
      agentRole: agentResult.agentName,
      intent,
      nlu,
      language,
      contextSummary: historyContext?.hasRelevantHistory ? historyContext.contextBrief : 'No specific stored profile risk factor triggered for this query.',
      conversationSummary: nlu.conversationSummary,
      retrievedEvidence: agentResult.evidence,
      safetyDirectives: agentResult.safetyDirectives
    });

    try {
      emitStep(5, `OpenAI Responses API (${llmStatus.model})`, 'Generating patient-centric grounded response');
      let llmOut = await callConfiguredLlm({ systemPrompt: basePrompt, messages: convoMessages, image });
      let candidateText = llmOut?.text || '';
      let check = validateGeneratedResponse({
        reply: candidateText,
        nlu,
        intent,
        citations: preValidatedCitations,
        evidence: agentResult.evidence,
        historyContext,
        emergencyDetected: false
      });

      if (!check.valid) {
        emitStep(5, 'AI Quality Check — Retrying Once', check.issues.join(' | '));
        const correctivePrompt = `${basePrompt}\n\nQUALITY CORRECTION REQUIRED (PREVIOUS DRAFT FAILED):\n- Fix these exact issues: ${check.issues.join('; ')}`;
        const retryOut = await callConfiguredLlm({ systemPrompt: correctivePrompt, messages: convoMessages, image });
        const retryCheck = validateGeneratedResponse({
          reply: retryOut?.text || '',
          nlu,
          intent,
          citations: preValidatedCitations,
          evidence: agentResult.evidence,
          historyContext,
          emergencyDetected: false
        });
        if (retryCheck.valid) {
          llmOut = retryOut;
          candidateText = retryOut.text;
          check = retryCheck;
        }
      }

      if (check.valid && candidateText) {
        finalReply = candidateText;
        engine = `${llmOut.provider}-${llmOut.api}+rag`;
      } else {
        qualityReport = check;
      }
      await streamText(finalReply, onChunk, 10);
    } catch (err) {
      llmError = { code: err.code || 'OPENAI_API_ERROR', message: err.message };
      console.warn(`[Orchestrator] LLM call failed (${err.code || 'ERR'}: ${err.message}), using verified RAG fallback.`);
      emitStep(5, 'RAG Retrieval Fallback', llmError.message);
      await streamText(finalReply, onChunk, 10);
    }
  } else {
    llmError = llmStatus.configured
      ? null
      : {
          code: 'OPENAI_NOT_CONFIGURED',
          message: llmStatus.missingReason || 'OPENAI_API_KEY is not configured in .env.'
        };
    emitStep(5, 'Verified RAG Retrieval Mode', llmError?.message || 'Scope guard response ready');
    await streamText(finalReply, onChunk, 10);
  }

  // Final post-generation Citation & 10-Point Quality validation
  const finalCitations = validateCitations(preValidatedCitations, agentResult.evidence || [], nlu, intent, finalReply);
  const finalQuality = validateGeneratedResponse({
    reply: finalReply,
    nlu,
    intent,
    citations: finalCitations,
    evidence: agentResult.evidence,
    historyContext,
    emergencyDetected: false
  });
  qualityReport = finalQuality;

  return {
    reply: finalReply,
    engine,
    agentName: agentResult.agentName,
    intent,
    nluSummary: {
      primaryConcern: nlu.primaryConcern,
      mainHealthConcern: nlu.mainHealthConcern,
      symptoms: nlu.symptoms,
      bodyLocation: nlu.bodyLocation,
      laterality: nlu.laterality,
      duration: nlu.duration,
      severity: nlu.severity,
      frequency: nlu.frequency,
      triggeringFactors: nlu.triggeringFactors,
      relievingFactors: nlu.relievingFactors,
      pressureTenderness: nlu.pressureTenderness
    },
    historyContext: {
      hasRelevantHistory: Boolean(historyContext?.hasRelevantHistory),
      relevantNotes: historyContext?.relevantNotes || []
    },
    qualityCheck: qualityReport,
    emergencyDetected: false,
    citations: finalCitations,
    differentialMatches: agentResult.differentialMatches || [],
    safetyAlerts,
    recommendedTests: agentResult.recommendedTests || [],
    llmStatus,
    llmError,
    mlPrediction: {
      agentName: agentResult.agentName,
      intent,
      engine,
      llmError,
      nluSummary: {
        primaryConcern: nlu.primaryConcern,
        bodyLocation: nlu.bodyLocation,
        duration: nlu.duration
      },
      historyNotes: historyContext?.relevantNotes || [],
      citations: finalCitations,
      differentialMatches: agentResult.differentialMatches || [],
      safetyAlerts,
      recommendedTests: agentResult.recommendedTests || []
    }
  };
}

module.exports = {
  runMedicalOrchestrator,
  getKnowledgeSystemStats
};
