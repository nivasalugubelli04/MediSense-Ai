const express = require('express');
const router = express.Router();
const {
  postChat,
  getHistory,
  saveHistoryMessage,
  clearHistory,
  getSessions,
  getMLMetrics
} = require('../controllers/chatController');
const { protect } = require('../middleware/auth');
const { validateChat } = require('../middleware/validate');
const { chatLimiter } = require('../middleware/rateLimiters');

router.post('/chat', protect, chatLimiter, validateChat, postChat);
router.get('/chat/history', protect, getHistory);
router.post('/chat/history', protect, saveHistoryMessage);
router.delete('/chat/history', protect, clearHistory);
router.get('/sessions', protect, getSessions);
router.get('/ml/metrics', getMLMetrics);

module.exports = router;
