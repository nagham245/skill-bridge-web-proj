// One-off run of the deadline reminder job, e.g. from a platform cron job:
//   npm run jobs:reminders
require('dotenv').config({ quiet: true });
const prisma = require('../config/prisma');
const { sendDeadlineReminders } = require('./deadlineReminders');

sendDeadlineReminders()
  .then((result) => console.log('Deadline reminders:', result))
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
