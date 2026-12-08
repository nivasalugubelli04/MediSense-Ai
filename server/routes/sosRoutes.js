const express = require('express');
const router = express.Router();
const { getHospitals, triggerSos } = require('../controllers/sosController');
const { protect } = require('../middleware/auth');
const { validateSos } = require('../middleware/validate');

router.get('/hospitals', getHospitals);
router.post('/sos', protect, validateSos, triggerSos);

module.exports = router;
