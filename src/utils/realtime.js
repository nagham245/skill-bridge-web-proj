let io = null;

const setIO = (instance) => {
  io = instance;
};

const emitToUser = (userId, event, payload) =>
  io?.to(`user:${userId}`).emit(event, payload);

const emitToProject = (projectId, event, payload) =>
  io?.to(`project:${projectId}`).emit(event, payload);

const removeUserFromProjectRoom = (userId, projectId) =>
  io?.in(`user:${userId}`).socketsLeave(`project:${projectId}`);

// Sockets keep the user (and role) they authenticated with, so they are closed
// when the account changes role or is deleted; the client reconnects with fresh access.
const disconnectUser = (userId) => io?.in(`user:${userId}`).disconnectSockets(true);

module.exports = { setIO, emitToUser, emitToProject, removeUserFromProjectRoom, disconnectUser };