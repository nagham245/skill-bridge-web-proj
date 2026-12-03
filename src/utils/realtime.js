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

module.exports = { setIO, emitToUser, emitToProject, removeUserFromProjectRoom };