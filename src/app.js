const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');

const prisma = require('./config/prisma');
const { getAllowedOrigins, isProd } = require('./config/env');
const authRoutes = require('./routes/auth.routes');
const adminRoutes = require('./routes/admin.routes');
const userRoutes = require('./routes/user.routes');
const skillRoutes = require('./routes/skill.routes');
const projectRoutes = require('./routes/project.routes');
const invitationRoutes = require('./routes/invitation.routes');
const joinRequestRoutes = require('./routes/joinRequest.routes');
const notificationRoutes = require('./routes/notification.routes');
const analyticsRoutes = require('./routes/analytics.routes');
const docsRoutes = require('./routes/docs.routes');
const searchRoutes = require('./routes/search.routes');
const { originCheck } = require('./middleware/originCheck');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// behind Render/Railway the client IP comes from X-Forwarded-For (used by the rate limiter)
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
else if (isProd()) app.set('trust proxy', 1);

// API docs need inline scripts for Swagger UI, so they get their own relaxed CSP
app.use('/api/docs', helmet({ contentSecurityPolicy: false }), docsRoutes);

app.use(helmet());
app.use(
  cors({
    // only the configured frontend origins may call the API with cookies
    origin: (origin, cb) => cb(null, !origin || getAllowedOrigins().includes(origin.replace(/\/$/, ''))),
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/api/health', async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      database: 'connected',
      uptime: process.uptime(),
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({ status: 'error', database: 'disconnected' });
  }
});

// general API rate limit per client IP (login and registration have a stricter one)
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, message: 'Too many requests, please slow down' },
});

app.use('/api/v1', apiLimiter, originCheck);
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/skills', skillRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/invitations', invitationRoutes);
app.use('/api/v1/join-requests', joinRequestRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/search', searchRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

app.use(errorHandler);

module.exports = app;
