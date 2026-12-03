const express = require('express');
const { protect } = require('../middleware/auth');
const { listMyInvitations, respondToInvitation } = require('../controllers/team.controller');

const router = express.Router();

router.use(protect);

router.get('/', listMyInvitations);
router.post('/:id/accept', respondToInvitation('ACCEPTED'));
router.post('/:id/reject', respondToInvitation('REJECTED'));

module.exports = router;