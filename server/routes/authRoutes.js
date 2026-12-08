const express = require('express');
const router = express.Router();
const { signup, quickStart, login, demoLogin, me } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validateSignup, validateQuickStart, validateLogin } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiters');

router.post('/signup', authLimiter, validateSignup, signup);
router.post('/quick-start', authLimiter, validateQuickStart, quickStart);
router.post('/login', authLimiter, validateLogin, login);
router.post('/demo', authLimiter, demoLogin);
router.get('/me', protect, me);

module.exports = router;
