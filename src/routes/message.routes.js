const express = require('express');
const { requireMember } = require('../middleware/projectAccess');
const { listMessages, postMessage } = require('../controllers/message.controller');

const router = express.Router({ mergeParams: true });

router.use(requireMember);

router.get('/', listMessages);
router.post('/', postMessage);

module.exports = router;