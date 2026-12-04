require('dotenv').config({ quiet: true });
const http = require('http');
const { validateEnv } = require('./config/env');

let env;
try {
  env = validateEnv();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const app = require('./app');
const prisma = require('./config/prisma');
const { initSocket } = require('./config/socket');
const { startDeadlineReminderJob } = require('./jobs/deadlineReminders');

const server = http.createServer(app);
const io = initSocket(server);

let stopJobs = () => {};
if (process.env.DISABLE_JOBS !== 'true') {
  stopJobs = startDeadlineReminderJob({
    intervalMinutes: Number(process.env.REMINDER_INTERVAL_MINUTES) || 60,
  });
}

server.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
});

// graceful shutdown for platform restarts and deploys
const shutdown = (signal) => {
  console.log(`${signal} received, shutting down`);
  stopJobs();
  io.close();
  server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
