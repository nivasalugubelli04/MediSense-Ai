const express = require('express');
const router = express.Router();
const {
  postChat,
  streamChatSSE,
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
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');
const { validateChat } = require('../middleware/validate');
const { chatLimiter } = require('../middleware/rateLimiters');

router.post('/chat', protect, chatLimiter, validateChat, postChat);
router.post('/chat/stream', protect, chatLimiter, validateChat, streamChatSSE);
router.get('/chat/history', protect, getHistory);
router.post('/chat/history', protect, saveHistoryMessage);
router.delete('/chat/history', protect, clearHistory);
router.get('/sessions', protect, getSessions);

router.get('/conversations', protect, listConversations);
router.post('/conversations', protect, createConversation);
router.get('/conversations/:id/messages', protect, getConversationMessages);
router.delete('/conversations/:id', protect, deleteConversation);

router.get('/knowledge/stats', getKnowledgeStats);
router.get('/knowledge/search', searchKnowledge);
router.post('/knowledge/ingest', protect, ingestKnowledge);
// Backward-compatible alias
router.get('/ml/metrics', getKnowledgeStats);

module.exports = router;
