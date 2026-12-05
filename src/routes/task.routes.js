const express = require('express');
const { requireMember, requireLeader } = require('../middleware/projectAccess');
const {
  listTasks,
  getTask,
  createTask,
  updateTask,
  deleteTask,
} = require('../controllers/task.controller');
const { listComments, createComment, deleteComment } = require('../controllers/taskComment.controller');

const router = express.Router({ mergeParams: true });

router.use(requireMember);

router.get('/', listTasks);
router.post('/', requireLeader, createTask);
router.get('/:taskId', getTask);
router.patch('/:taskId', updateTask); // leader: any field, assignee: status only
router.delete('/:taskId', requireLeader, deleteTask);

// every project member can read and write the discussion on a task
router.get('/:taskId/comments', listComments);
router.post('/:taskId/comments', createComment);
router.delete('/:taskId/comments/:commentId', deleteComment);

module.exports = router;