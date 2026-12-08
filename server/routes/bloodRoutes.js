const express = require('express');
const router = express.Router();
const {
  getDonors,
  createRequest,
  cancelRequest,
  respondToRequest
} = require('../controllers/bloodController');
const { protect } = require('../middleware/auth');

router.get('/donors', protect, getDonors);
router.post('/request', protect, createRequest);
router.post('/cancel', protect, cancelRequest);
router.post('/respond', protect, respondToRequest);

module.exports = router;
