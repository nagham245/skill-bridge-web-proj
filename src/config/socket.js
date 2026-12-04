const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const { ZodError } = require('zod');
const prisma = require('./prisma');
const ApiError = require('../utils/ApiError');
const { setIO } = require('../utils/realtime');
const { getProjectAccess } = require('../middleware/projectAccess');
const { getAllowedOrigins } = require('./env');
const { createMessage } = require('../services/message.service');

const reply = (ack, payload) => typeof ack === 'function' && ack(payload);

const errorMessage = (err) => {
  if (err instanceof ZodError) return 'Invalid input';
  if (err.statusCode) return err.message;
  console.error(err);
  return 'Something went wrong';
};

function initSocket(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, cb) => cb(null, !origin || getAllowedOrigins().includes(origin.replace(/\/$/, ''))),
      credentials: true,
    },
    // CORS does not apply to WebSocket upgrades, so check the Origin here too:
    // stops another website from opening a socket with the user's cookie
    allowRequest: (req, cb) => {
      const origin = req.headers.origin?.replace(/\/$/, '');
      if (!origin) return cb(null, true);
      let sameHost = false;
      try {
        sameHost = new URL(origin).host === req.headers.host;
      } catch {
        sameHost = false;
      }
      cb(null, sameHost || getAllowedOrigins().includes(origin));
    },
  });
  setIO(io);

  // parse cookies on the handshake with the same parser the REST API uses (cookie-parser)
  io.engine.use(cookieParser());

  // Authenticate with the same HTTP-only cookie the REST API uses
  io.use(async (socket, next) => {
    try {
      const { token } = socket.request.cookies ?? {};
      if (!token) return next(new Error('Not authenticated'));

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await prisma.user.findUnique({
        where: { id: payload.id },
        select: { id: true, name: true, email: true, role: true },
      });
      if (!user) return next(new Error('Not authenticated'));

      socket.user = user;
      next();
    } catch {
      next(new Error('Not authenticated'));
    }
  });

  io.on('connection', (socket) => {
    // personal room: notifications are delivered here
    socket.join(`user:${socket.user.id}`);

    socket.on('project:join', async (projectId, ack) => {
      try {
        const access = await getProjectAccess(Number(projectId), socket.user);
        if (!access.isMember) throw new ApiError(403, 'You are not a member of this project');
        await socket.join(`project:${access.project.id}`);
        reply(ack, { ok: true });
      } catch (err) {
        reply(ack, { ok: false, message: errorMessage(err) });
      }
    });

    socket.on('project:leave', (projectId) => {
      socket.leave(`project:${Number(projectId)}`);
    });

    socket.on('message:send', async (payload, ack) => {
      try {
        const { projectId, content } = payload ?? {};
        await createMessage({ projectId: Number(projectId), user: socket.user, content });
        reply(ack, { ok: true });
      } catch (err) {
        reply(ack, { ok: false, message: errorMessage(err) });
      }
    });
  });

  return io;
}

module.exports = { initSocket };