const { ensureRagIndexInitialized } = require('../rag/documentIngestor');
const { vectorStore } = require('../rag/vectorStore');
const { extractConversationContext } = require('./contextManager');
const { detectEmergency } = require('./emergencyAgent');
const { isMedicineIntent, runMedicineAgent } = require('./medicineAgent');
const { runSymptomAgent } = require('./symptomAgent');
const { detectSpecializedDomain, runKnowledgeOrPreventionAgent } = require('./specializedAgents');
const { buildGroundedSystemPrompt, callConfiguredLlm, getLlmPublicStatus } = require('../services/llmService');

function isSymptomDescriptionIntent(ctx, image) {
  if (image?.base64) return true;
  if (ctx.activeUserUtterances.length > 0 && ctx.extracted.hasFollowUpSymptom && !isMedicineIntent(ctx.currentText)) {
    return true;
  }
  return /\b(i have|i am having|i feel|feeling|experiencing|suffering|since|for \d+ days?|pain|fever|headache|dizzy|dizziness|cough|cold|rash|itch|bleeding|nausea|vomit|diarrhea|swelling|burn|cut|hurt|ache|burning urination|shortness of breath|weakness|fatigue|numb|symptom|simtomeus)\b/i.test(ctx.normalizedCurrent);
}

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

  // Step 1: Context Manager
  const ctx = extractConversationContext({ text, history, user, profile, language });
  emitStep(1, 'Conversation Context Manager', `Loaded patient context${ctx.activeUserUtterances.length ? ` & ${ctx.activeUserUtterances.length} prior turn(s)` : ''}`);

  // Step 2: Emergency Detection Agent (always executes first, never delayed)
  const emergency = detectEmergency(ctx, user?.location);
  if (emergency.isEmergency) {
    emitStep(2, 'Emergency Detection Agent', `CRITICAL trigger matched: ${emergency.title} (112 / 108 / SOS ready)`);
    await streamText(emergency.reply, onChunk, 8);
    return {
      reply: emergency.reply,
      engine: 'emergency-detection-agent',
      agentName: 'Emergency Detection Agent',
      emergencyDetected: true,
      emergencyInfo: {
        ruleId: emergency.ruleId,
        title: emergency.title,
        nearestHospital: emergency.nearestHospital,
        emergencyNumbers: emergency.emergencyNumbers,
        sosActionAvailable: true
      },
      citations: emergency.citations,
      llmStatus: getLlmPublicStatus(),
      mlPrediction: {
        category: 'emergency_escalation',
        agentName: 'Emergency Detection Agent',
        emergencyDetected: true,
        emergencyNumbers: emergency.emergencyNumbers,
        nearestHospital: emergency.nearestHospital,
        citations: emergency.citations
      }
    };
  }

  // Step 3: Route to Specialized Agent(s) + Retrieve RAG & Live Medical Knowledge
  let agentResult;
  if (isMedicineIntent(ctx.currentText)) {
    emitStep(2, 'Orchestrator Routing', 'Routing to Medicine Information Agent (openFDA + RxNorm + MedlinePlus)');
    agentResult = await runMedicineAgent({ ctx });
  } else if (isSymptomDescriptionIntent(ctx, image)) {
    emitStep(2, 'Orchestrator Routing', 'Routing to Symptom Analysis Agent (Multi-turn context + RAG + MedlinePlus)');
    agentResult = await runSymptomAgent({ ctx, image });
  } else {
    const domain = detectSpecializedDomain(ctx.currentText);
    const routeName = domain === 'prevention' ? 'Prevention & Wellness Agent' : domain === 'disease' ? 'Disease Information Agent' : 'Medical Knowledge Agent';
    emitStep(2, 'Orchestrator Routing', `Routing to ${routeName} (RAG + WHO/CDC/NIH/PubMed)`);
    agentResult = await runKnowledgeOrPreventionAgent({ ctx, mode: domain });
  }

  emitStep(3, 'Medical RAG & API Retrieval', `Retrieved ${agentResult.evidence.length} verified reference snippet(s) & ${agentResult.citations.length} citation(s)`);

  // Step 4: Safety & LLM Synthesis (when configured in backend .env)
  const safetyAlerts = [];
  if (ctx.profileMeta.allergies) {
    safetyAlerts.push(`Recorded patient allergy: ${ctx.profileMeta.allergies}`);
  }
  emitStep(4, 'Medical Safety & Citation Check', agentResult.safetyDirectives?.[0] || 'Evidence & disclaimer guardrails verified');

  let finalReply = agentResult.fallbackReply;
  let engine = 'rag-evidence-retrieval-fallback';
  let llmError = null;
  const llmStatus = getLlmPublicStatus();

  if (llmStatus.configured) {
    try {
      emitStep(5, `OpenAI Responses API (${llmStatus.model})`, 'Streaming source-grounded medical response from retrieved references');
      const sysPrompt = buildGroundedSystemPrompt({
        agentRole: agentResult.agentName,
        language,
        contextSummary: ctx.patientSummary,
        retrievedEvidence: agentResult.evidence,
        safetyDirectives: agentResult.safetyDirectives
      });
      const convoMessages = [...(history || []).slice(-10), { role: 'user', content: ctx.currentText || 'Image attached' }];
      const llmOut = await callConfiguredLlm({ systemPrompt: sysPrompt, messages: convoMessages, image, onChunk });
      if (llmOut?.text) {
        finalReply = llmOut.text;
        engine = `${llmOut.provider}-${llmOut.api}+rag`;
        if (!llmOut.streamed) {
          await streamText(finalReply, onChunk, 10);
        }
      }
    } catch (err) {
      llmError = { code: err.code || 'OPENAI_API_ERROR', message: err.message };
      console.warn(`[Orchestrator] LLM call failed (${err.code || 'ERR'}: ${err.message}), using verified RAG fallback.`);
      emitStep(5, 'RAG Retrieval Fallback', llmError.message);
      await streamText(finalReply, onChunk, 10);
    }
  } else {
    llmError = {
      code: 'OPENAI_NOT_CONFIGURED',
      message: llmStatus.missingReason || 'OPENAI_API_KEY is not configured in .env.'
    };
    emitStep(5, 'Verified RAG Retrieval Mode', llmError.message);
    await streamText(finalReply, onChunk, 10);
  }

  const uniqueCitations = [];
  const seenUrls = new Set();
  for (const c of agentResult.citations || []) {
    const key = `${c.title}::${c.url}`;
    if (!seenUrls.has(key)) {
      seenUrls.add(key);
      uniqueCitations.push(c);
    }
  }

  return {
    reply: finalReply,
    engine,
    agentName: agentResult.agentName,
    emergencyDetected: false,
    citations: uniqueCitations.slice(0, 6),
    differentialMatches: agentResult.differentialMatches || [],
    safetyAlerts,
    recommendedTests: agentResult.recommendedTests || [],
    llmStatus,
    llmError,
    mlPrediction: {
      agentName: agentResult.agentName,
      engine,
      llmError,
      citations: uniqueCitations.slice(0, 6),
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
