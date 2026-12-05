const express = require('express');
const { protect } = require('../middleware/auth');
const {
  getMyProfile,
  updateMyProfile,
  setMySkill,
  removeMySkill,
  listMembers,
  getMember,
} = require('../controllers/user.controller');
const { listMyTasks } = require('../controllers/task.controller');
const { getMyRecommendations } = require('../controllers/recommendation.controller');

const router = express.Router();

router.use(protect);

// /me routes must come BEFORE /:id, or "me" would be treated as an id
router.get('/me', getMyProfile);
router.patch('/me', updateMyProfile);
router.put('/me/skills/:skillId', setMySkill);
router.delete('/me/skills/:skillId', removeMySkill);
router.get('/me/tasks', listMyTasks);
router.get('/me/recommendations', getMyRecommendations);

router.get('/', listMembers);
router.get('/:id', getMember);

module.exports = router;