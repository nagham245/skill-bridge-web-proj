const express = require('express');
const { protect } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { listUsers, updateUserRole, deleteUser, getPlatformStats } = require('../controllers/admin.controller');

const router = express.Router();

router.use(protect, authorize('ADMIN'));

router.get('/stats', getPlatformStats);
router.get('/users', listUsers);
router.patch('/users/:id/role', updateUserRole);
router.delete('/users/:id', deleteUser);

module.exports = router;