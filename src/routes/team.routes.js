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
const {
  createJoinRequest,
  listProjectJoinRequests,
  respondToJoinRequest,
} = require('../controllers/joinRequest.controller');

const router = express.Router({ mergeParams: true });

// Middleware is attached per route on purpose: this router is mounted at /:id,
// so a router-wide check would also block GET /projects/:id for non-members.
router.post('/invitations', requireMember, requireLeader, sendInvitation);
router.get('/invitations', requireMember, requireLeader, listProjectInvitations);
router.delete('/invitations/:invitationId', requireMember, requireLeader, cancelInvitation);

// anyone signed in can ask to join a public project; the leader answers
router.post('/join-requests', createJoinRequest);
router.get('/join-requests', requireMember, requireLeader, listProjectJoinRequests);
router.post('/join-requests/:requestId/accept', requireMember, requireLeader, respondToJoinRequest('ACCEPTED'));
router.post('/join-requests/:requestId/reject', requireMember, requireLeader, respondToJoinRequest('REJECTED'));

router.get('/members', requireMember, listMembers);
router.delete('/members/:userId', requireMember, removeMember);
router.patch('/members/:userId/role', requireMember, requireLeader, changeMemberRole);
router.post('/transfer-leadership', requireMember, requireLeader, transferLeadership);

module.exports = router;