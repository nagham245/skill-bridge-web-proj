const express = require('express');
const { protect } = require('../middleware/auth');
const { listMyJoinRequests, cancelMyJoinRequest } = require('../controllers/joinRequest.controller');

const router = express.Router();

router.use(protect);

router.get('/', listMyJoinRequests);
router.delete('/:requestId', cancelMyJoinRequest);

module.exports = router;
