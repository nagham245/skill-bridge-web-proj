const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { listSkills, createSkill } = require('../controllers/skill.controller');

const router = express.Router();

router.use(protect);

router.get('/', listSkills);
router.post('/', authorize('ADMIN'), createSkill);

module.exports = router;