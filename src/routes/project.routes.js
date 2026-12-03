const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const {
  createProject,
  listProjects,
  getProject,
  updateProject,
  deleteProject,
  getCandidates,
} = require('../controllers/project.controller');

const teamRoutes = require('./team.routes');
const taskRoutes = require('./task.routes');
const messageRoutes = require('./message.routes');
const attachmentRoutes = require('./attachment.routes');

const router = express.Router();

router.use(protect);

router.get('/', listProjects);
router.post('/', authorize('ADMIN', 'LEADER'), createProject);

router.get('/:id/candidates', getCandidates);

router.use('/:id/tasks', taskRoutes);
router.use('/:id/messages', messageRoutes);
router.use('/:id/attachments', attachmentRoutes);
router.use('/:id', teamRoutes); // /invitations and /members

router.get('/:id', getProject);
router.patch('/:id', updateProject);
router.delete('/:id', deleteProject);

module.exports = router;