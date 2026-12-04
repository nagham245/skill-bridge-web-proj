const express = require('express');
const { requireMember, requireLeader } = require('../middleware/projectAccess');
const {
  sendInvitation,
  listProjectInvitations,
  cancelInvitation,
  listMembers,
  removeMember,
  changeMemberRole,
  transferLeadership,
} = require('../controllers/team.controller');

const router = express.Router({ mergeParams: true });

// Middleware is attached per route on purpose: this router is mounted at /:id,
// so a router-wide check would also block GET /projects/:id for non-members.
router.post('/invitations', requireMember, requireLeader, sendInvitation);
router.get('/invitations', requireMember, requireLeader, listProjectInvitations);
router.delete('/invitations/:invitationId', requireMember, requireLeader, cancelInvitation);

router.get('/members', requireMember, listMembers);
router.delete('/members/:userId', requireMember, removeMember);
router.patch('/members/:userId/role', requireMember, requireLeader, changeMemberRole);
router.post('/transfer-leadership', requireMember, requireLeader, transferLeadership);

module.exports = router;