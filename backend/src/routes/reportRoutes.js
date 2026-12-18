const express = require('express');
const router = express.Router();
const reportController = require('../controllers/reportController');
const authMiddleware = require('../middleware/auth');

// All report routes require authentication
router.use(authMiddleware);

router.get('/', reportController.getReports);

module.exports = router;
