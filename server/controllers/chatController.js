const ChatMessage = require('../models/ChatMessage');
const SessionLog = require('../models/SessionLog');
const HealthProfile = require('../models/HealthProfile');
const { generateTriageReply } = require('../services/claudeService');
const { mlModel } = require('../ml/triageMLModel');

function detectRiskFromReply(text = '') {
  const u = text.toUpperCase();
  if (
    u.includes('RISK LEVEL: HIGH') ||
    u.includes('RISK LEVEL: CRITICAL') ||
    u.includes('URGENCY: CRITICAL') ||
    u.includes('URGENCY: HIGH')
  ) {
    return 'HIGH';
  }
  if (u.includes('RISK LEVEL: MEDIUM') || u.includes('URGENCY: MEDIUM')) {
    return 'MEDIUM';
  }
  return 'LOW';
}

async function postChat(req, res) {
  try {
    const text = String(req.body.text || '').trim();
    const imageBase64 = req.body.imageBase64 || null;
    const mimeType = req.body.mimeType || 'image/jpeg';
    const imageMetrics = req.body.imageMetrics || null;
    const language = req.body.language || 'en-IN';

    const profile = await HealthProfile.findOne({ user: req.user._id });
    const recentMsgs = await ChatMessage.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(14);
    const history = recentMsgs.reverse().map(m => ({ role: m.role, content: m.content }));

    const storedUserText = text || '[Symptom image attached]';
    const imageDataUrl = imageBase64 ? `data:${mimeType};base64,${imageBase64}` : null;

    await ChatMessage.create({
      user: req.user._id,
      role: 'user',
      content: storedUserText,
      imageDataUrl,
      language,
      createdAt: new Date()
    });

    const result = await generateTriageReply({
      text,
      image: imageBase64 ? { base64: imageBase64, mimeType, metrics: imageMetrics } : null,
      user: req.user,
      profile,
      history,
      language
    });

    await ChatMessage.create({
      user: req.user._id,
      role: 'assistant',
      content: result.reply,
      language,
      mlPrediction: result.mlPrediction,
      createdAt: new Date()
    });

    // Keep last 30 chat messages per user
    const allMsgs = await ChatMessage.find({ user: req.user._id }).sort({ createdAt: -1 });
    if (allMsgs.length > 30) {
      const idsToDrop = allMsgs.slice(30).map(m => m._id);
      await ChatMessage.deleteMany({ _id: { $in: idsToDrop } });
    }

    const risk = detectRiskFromReply(result.reply);
    const summary = (text || 'Image analysis').slice(0, 60);
    await SessionLog.create({
      user: req.user._id,
      summary,
      risk,
      ts: new Date()
    });

    // Keep last 20 session logs per user
    const allSessions = await SessionLog.find({ user: req.user._id }).sort({ ts: -1 });
    if (allSessions.length > 20) {
      const dropIds = allSessions.slice(20).map(s => s._id);
      await SessionLog.deleteMany({ _id: { $in: dropIds } });
    }

    const sessions = await SessionLog.find({ user: req.user._id }).sort({ ts: -1 }).limit(20);
    return res.json({
      reply: result.reply,
      engine: result.engine,
      risk,
      mlPrediction: result.mlPrediction,
      sessions
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Chat triage failed.' });
  }
}

async function getHistory(req, res) {
  try {
    const messages = await ChatMessage.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    return res.json({ messages: messages.reverse() });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to load chat history.' });
  }
}

async function saveHistoryMessage(req, res) {
  try {
    const { role, content, language } = req.body || {};
    if (!role || !content) return res.status(400).json({ error: 'role and content required.' });
    const msg = await ChatMessage.create({
      user: req.user._id,
      role,
      content,
      language: language || 'en-IN',
      createdAt: new Date()
    });
    return res.status(201).json({ message: msg });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Failed to save message.' });
  }
}

async function clearHistory(req, res) {
  try {
    await ChatMessage.deleteMany({ user: req.user._id });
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

function getMLMetrics(req, res) {
  return res.json({ metrics: mlModel.metrics });
}

module.exports = {
  postChat,
  getHistory,
  saveHistoryMessage,
  clearHistory,
  getSessions,
  getMLMetrics
};
