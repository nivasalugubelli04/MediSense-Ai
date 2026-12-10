const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const SessionLog = require('../models/SessionLog');
const HealthProfile = require('../models/HealthProfile');
const EmergencyEvent = require('../models/EmergencyEvent');
const AuditLog = require('../models/AuditLog');
const MedicalDocument = require('../models/MedicalDocument');
const MedicalChunk = require('../models/MedicalChunk');
const DrugInformation = require('../models/DrugInformation');
const User = require('../models/User');
const { runMedicalOrchestrator, getKnowledgeSystemStats } = require('../agents/orchestrator');
const { vectorStore } = require('../rag/vectorStore');
const { runIngestionPipeline, ensureRagIndexInitialized, syncRagToDatabase } = require('../rag/documentIngestor');
const { getDbStatus } = require('../config/db');
const { getConfigurationStatus } = require('../config/envConfig');

function detectRiskFromReply(text = '') {
  const u = text.toUpperCase();
  if (
    u.includes('RISK LEVEL: HIGH') ||
    u.includes('RISK LEVEL: CRITICAL') ||
    u.includes('URGENCY: CRITICAL') ||
    u.includes('URGENCY: HIGH') ||
    u.includes('EMERGENCY WARNING')
  ) {
    return 'HIGH';
  }
  if (u.includes('RISK LEVEL: MEDIUM') || u.includes('URGENCY: MEDIUM')) {
    return 'MEDIUM';
  }
  return 'LOW';
}

async function resolveUserConversation(userId, conversationId, seedTitle) {
  if (conversationId) {
    const existing = await Conversation.findOne({ _id: conversationId, user: userId });
    if (!existing) {
      const err = new Error('Conversation not found or unauthorized.');
      err.status = 404;
      throw err;
    }
    return existing;
  }

  let latest = await Conversation.findOne({ user: userId, active: true }).sort({ lastMessageAt: -1 });
  if (!latest) {
    latest = await Conversation.create({
      user: userId,
      title: String(seedTitle || 'Health Consultation').slice(0, 80),
      lastAgent: 'Medical Knowledge Agent',
      messageCount: 0,
      lastMessageAt: new Date(),
      active: true
    });
  }
  return latest;
}

async function processUserChatTurn({
  user,
  text,
  imageBase64,
  mimeType,
  imageMetrics,
  language = 'en-IN',
  conversationId = null,
  clientMessageId = null,
  onStep,
  onChunk
}) {
  const startedAt = Date.now();
  const cleanText = String(text || '').trim();
  const safeMime = mimeType || 'image/jpeg';

  // Prevent duplicate message storage on retry/double-submit when clientMessageId is provided
  if (clientMessageId) {
    const existingUserMsg = await ChatMessage.findOne({ user: user._id, clientMessageId });
    if (existingUserMsg) {
      const nextAssistant = await ChatMessage.findOne({
        user: user._id,
        conversation: existingUserMsg.conversation,
        role: 'assistant',
        createdAt: { $gte: existingUserMsg.createdAt }
      }).sort({ createdAt: 1 });
      if (nextAssistant) {
        return {
          reply: nextAssistant.content,
          engine: nextAssistant.engine || 'cached-dedup',
          agentName: nextAssistant.agentName || 'Medical Knowledge Agent',
          citations: nextAssistant.citations || [],
          emergencyDetected: Boolean(nextAssistant.emergencyDetected),
          conversationId: String(existingUserMsg.conversation),
          mlPrediction: nextAssistant.mlPrediction,
          deduplicated: true
        };
      }
    }
  }

  const conversation = await resolveUserConversation(user._id, conversationId, cleanText || 'Symptom Image Review');
  const profile = await HealthProfile.findOne({ user: user._id });

  const recentMsgs = await ChatMessage.find({ user: user._id, conversation: conversation._id })
    .sort({ createdAt: -1 })
    .limit(14);
  const history = recentMsgs.reverse().map(m => ({ role: m.role, content: m.content }));

  const storedUserText = cleanText || '[Symptom image attached]';
  const imageDataUrl = imageBase64 ? `data:${safeMime};base64,${imageBase64}` : null;

  await ChatMessage.create({
    user: user._id,
    conversation: conversation._id,
    clientMessageId: clientMessageId || undefined,
    role: 'user',
    content: storedUserText,
    imageDataUrl,
    language,
    createdAt: new Date()
  });

  const result = await runMedicalOrchestrator({
    text: cleanText,
    image: imageBase64 ? { base64: imageBase64, mimeType: safeMime, metrics: imageMetrics || null } : null,
    user,
    profile,
    history,
    language,
    onStep,
    onChunk
  });

  await ChatMessage.create({
    user: user._id,
    conversation: conversation._id,
    role: 'assistant',
    content: result.reply,
    agentName: result.agentName,
    engine: result.engine,
    citations: result.citations || [],
    emergencyDetected: Boolean(result.emergencyDetected),
    language,
    mlPrediction: result.mlPrediction,
    createdAt: new Date()
  });

  // Update conversation metadata
  const currentCount = (conversation.messageCount || 0) + 2;
  const nextTitle = conversation.messageCount === 0 && cleanText
    ? cleanText.slice(0, 72)
    : conversation.title;
  await Conversation.findByIdAndUpdate(conversation._id, {
    title: nextTitle,
    lastAgent: result.agentName || conversation.lastAgent,
    messageCount: currentCount,
    emergencyFlagged: Boolean(conversation.emergencyFlagged || result.emergencyDetected),
    lastMessageAt: new Date()
  });

  const risk = result.emergencyDetected ? 'HIGH' : detectRiskFromReply(result.reply);
  const summary = (cleanText || 'Image analysis').slice(0, 60);
  await SessionLog.create({
    user: user._id,
    summary,
    risk,
    ts: new Date()
  });

  const allSessions = await SessionLog.find({ user: user._id }).sort({ ts: -1 });
  if (allSessions.length > 20) {
    const dropIds = allSessions.slice(20).map(s => s._id);
    await SessionLog.deleteMany({ _id: { $in: dropIds } });
  }

  if (result.emergencyDetected) {
    await EmergencyEvent.create({
      user: user._id,
      conversation: conversation._id,
      triggerSource: 'chat-detection',
      ruleId: result.emergencyInfo?.ruleId || 'emergency-chat',
      title: result.emergencyInfo?.title || 'Emergency Warning Signs Detected',
      hospitalName: result.emergencyInfo?.nearestHospital?.name || '',
      hospitalPhone: result.emergencyInfo?.nearestHospital?.phone || '',
      coords: user.location || { lat: 13.0827, lng: 80.2707 },
      emergencyNumbers: ['112', '108'],
      guardianNotified: false,
      guardianDeliveryMode: 'none',
      status: 'warning-issued'
    }).catch(() => {});
  }

  await AuditLog.create({
    user: user._id,
    action: 'chat:turn',
    resource: 'messages',
    status: result.llmError && result.llmError.code !== 'OPENAI_NOT_CONFIGURED' ? 'warning' : 'success',
    engine: result.engine,
    emergencyDetected: Boolean(result.emergencyDetected),
    latencyMs: Date.now() - startedAt,
    detail: `Agent=${result.agentName || 'unknown'}; Citations=${(result.citations || []).length}`
  }).catch(() => {});

  const sessions = await SessionLog.find({ user: user._id }).sort({ ts: -1 }).limit(20);
  return {
    ...result,
    conversationId: String(conversation._id),
    conversationTitle: nextTitle,
    risk,
    sessions
  };
}

async function postChat(req, res) {
  try {
    const output = await processUserChatTurn({
      user: req.user,
      text: req.body.text,
      imageBase64: req.body.imageBase64 || null,
      mimeType: req.body.mimeType || 'image/jpeg',
      imageMetrics: req.body.imageMetrics || null,
      language: req.body.language || 'en-IN',
      conversationId: req.body.conversationId || null,
      clientMessageId: req.body.clientMessageId || null
    });
    return res.json(output);
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Chat triage failed.' });
  }
}

async function streamChatSSE(req, res) {
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  const sendEvent = (event, data) => {
    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    const output = await processUserChatTurn({
      user: req.user,
      text: req.body.text,
      imageBase64: req.body.imageBase64 || null,
      mimeType: req.body.mimeType || 'image/jpeg',
      imageMetrics: req.body.imageMetrics || null,
      language: req.body.language || 'en-IN',
      conversationId: req.body.conversationId || null,
      clientMessageId: req.body.clientMessageId || null,
      onStep: stepInfo => sendEvent('step', stepInfo),
      onChunk: (delta, fullText) => sendEvent('chunk', { delta, fullText })
    });
    sendEvent('complete', output);
    res.end();
  } catch (err) {
    sendEvent('error', { error: err.message || 'Streaming failed.' });
    res.end();
  }
}

async function listConversations(req, res) {
  try {
    const conversations = await Conversation.find({ user: req.user._id, active: true })
      .sort({ lastMessageAt: -1 })
      .limit(25);
    return res.json({ conversations });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load conversations.' });
  }
}

async function createConversation(req, res) {
  try {
    const title = String(req.body?.title || 'New Health Consultation').trim().slice(0, 80);
    const conv = await Conversation.create({
      user: req.user._id,
      title,
      lastAgent: 'Medical Knowledge Agent',
      messageCount: 0,
      lastMessageAt: new Date(),
      active: true
    });
    return res.status(201).json({ conversation: conv });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to create conversation.' });
  }
}

async function getConversationMessages(req, res) {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    const messages = await ChatMessage.find({ user: req.user._id, conversation: conv._id })
      .sort({ createdAt: 1 })
      .limit(60);
    return res.json({ conversation: conv, messages });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load conversation messages.' });
  }
}

async function deleteConversation(req, res) {
  try {
    const conv = await Conversation.findOne({ _id: req.params.id, user: req.user._id });
    if (!conv) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    await ChatMessage.deleteMany({ user: req.user._id, conversation: conv._id });
    await Conversation.deleteMany({ _id: conv._id, user: req.user._id });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to delete conversation.' });
  }
}

async function getHistory(req, res) {
  try {
    const conversationId = req.query.conversationId || null;
    let conv = null;
    if (conversationId) {
      conv = await Conversation.findOne({ _id: conversationId, user: req.user._id });
      if (!conv) return res.status(404).json({ error: 'Conversation not found.' });
    } else {
      conv = await Conversation.findOne({ user: req.user._id, active: true }).sort({ lastMessageAt: -1 });
    }

    const query = conv ? { user: req.user._id, conversation: conv._id } : { user: req.user._id };
    const messages = await ChatMessage.find(query)
      .sort({ createdAt: -1 })
      .limit(40);
    return res.json({ conversation: conv, messages: messages.reverse() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load chat history.' });
  }
}

async function saveHistoryMessage(req, res) {
  try {
    const { role, content, language, conversationId } = req.body || {};
    if (!role || !content) return res.status(400).json({ error: 'role and content required.' });
    const conv = await resolveUserConversation(req.user._id, conversationId || null, content.slice(0, 60));
    const msg = await ChatMessage.create({
      user: req.user._id,
      conversation: conv._id,
      role,
      content,
      language: language || 'en-IN',
      createdAt: new Date()
    });
    return res.status(201).json({ message: msg, conversationId: String(conv._id) });
  } catch (err) {
    return res.status(err.status || 500).json({ error: err.message || 'Failed to save message.' });
  }
}

async function clearHistory(req, res) {
  try {
    const conversationId = req.query.conversationId || null;
    if (conversationId) {
      await ChatMessage.deleteMany({ user: req.user._id, conversation: conversationId });
      await Conversation.deleteMany({ _id: conversationId, user: req.user._id });
    } else {
      await ChatMessage.deleteMany({ user: req.user._id });
      await Conversation.deleteMany({ user: req.user._id });
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to clear chat history.' });
  }
}

async function getSessions(req, res) {
  try {
    const sessions = await SessionLog.find({ user: req.user._id }).sort({ ts: -1 }).limit(20);
    return res.json({ sessions });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load sessions.' });
  }
}

async function getKnowledgeStats(req, res) {
  const base = getKnowledgeSystemStats();
  const db = getDbStatus();
  const config = getConfigurationStatus();

  let collections = {};
  try {
    collections = {
      users: await User.countDocuments({}),
      patient_profiles: await HealthProfile.countDocuments({}),
      conversations: await Conversation.countDocuments({}),
      messages: await ChatMessage.countDocuments({}),
      medical_documents: await MedicalDocument.countDocuments({}),
      medical_chunks: await MedicalChunk.countDocuments({}),
      drug_information: await DrugInformation.countDocuments({}),
      emergency_events: await EmergencyEvent.countDocuments({}),
      audit_logs: await AuditLog.countDocuments({})
    };
  } catch {}

  return res.json({
    ...base,
    db,
    config,
    collections
  });
}

function searchKnowledge(req, res) {
  ensureRagIndexInitialized();
  const q = String(req.query.q || '').trim();
  if (!q) return res.status(400).json({ error: 'Query parameter q is required.' });
  const topK = Math.min(10, Math.max(1, Number(req.query.topK || 5)));
  const category = req.query.category ? String(req.query.category) : null;
  const results = vectorStore.search(q, { topK, category });
  return res.json({ query: q, count: results.length, results });
}

async function ingestKnowledge(req, res) {
  const records = Array.isArray(req.body?.records) ? req.body.records : [];
  const summary = runIngestionPipeline(records);
  const dbSync = await syncRagToDatabase(records).catch(err => ({ error: err.message }));
  return res.json({ ok: true, ...summary, dbSync });
}

module.exports = {
  postChat,
  streamChatSSE,
  processUserChatTurn,
  listConversations,
  createConversation,
  getConversationMessages,
  deleteConversation,
  getHistory,
  saveHistoryMessage,
  clearHistory,
  getSessions,
  getKnowledgeStats,
  searchKnowledge,
  ingestKnowledge
};
