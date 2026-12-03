const express = require('express');
const { requireMember, requireLeader } = require('../middleware/projectAccess');
const {
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/task.controller');

const router = express.Router({ mergeParams: true });

router.use(requireMember);

router.get('/', listTasks);
router.post('/', requireLeader, createTask);
router.get('/:taskId', getTask);
router.patch('/:taskId', updateTask); // leader: any field, assignee: status only
router.delete('/:taskId', requireLeader, deleteTask);

module.exports = router;