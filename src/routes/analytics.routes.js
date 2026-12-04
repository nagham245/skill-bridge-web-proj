const express = require('express');
const { protect } = require('../middleware/auth');
const { getMyDashboard, getLedProjectsAnalytics } = require('../controllers/analytics.controller');

const router = express.Router();

router.use(protect);

router.get('/me', getMyDashboard);
router.get('/projects', getLedProjectsAnalytics);

module.exports = router;
