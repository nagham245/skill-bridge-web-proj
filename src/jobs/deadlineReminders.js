const prisma = require('../config/prisma');
const { createNotification } = require('../services/notification.service');

const HOUR = 60 * 60 * 1000;

// Reminds assignees about unfinished tasks due within the next `windowHours`.
// Each task is reminded once; changing its deadline makes it eligible again
// (see updateTask). Safe to run from several instances: a task is claimed with
// a conditional update before its notification is sent.
async function sendDeadlineReminders({ now = new Date(), windowHours = 24 } = {}) {
  const tasks = await prisma.task.findMany({
    where: {
      status: { not: 'DONE' },
      assignedToId: { not: null },
      reminderSentAt: null,
      deadline: { gte: now, lte: new Date(now.getTime() + windowHours * HOUR) },
      project: { status: { notIn: ['COMPLETED', 'ARCHIVED'] } },
    },
    select: {
      id: true,
      title: true,
      deadline: true,
      assignedToId: true,
      project: { select: { id: true, title: true } },
    },
  });

  let sent = 0;
  for (const task of tasks) {
    const { count } = await prisma.task.updateMany({
      where: { id: task.id, reminderSentAt: null },
      data: { reminderSentAt: now },
    });
    if (count === 0) continue; // another instance claimed it

    const notification = await createNotification({
      userId: task.assignedToId,
      type: 'TASK_DEADLINE',
      message: `"${task.title}" in "${task.project.title}" is due ${task.deadline.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
      link: `/projects/${task.project.id}/tasks`,
    });
    if (notification) sent += 1;
  }
  return { checked: tasks.length, sent };
}

// In-process scheduler (the blueprint's "simpler scheduled worker" option)
function startDeadlineReminderJob({ intervalMinutes = 60 } = {}) {
  const run = () =>
    sendDeadlineReminders().catch((err) => console.error('Deadline reminder job failed:', err.message));

  run();
  const timer = setInterval(run, intervalMinutes * 60 * 1000);
  timer.unref();
  return () => clearInterval(timer);
}

module.exports = { sendDeadlineReminders, startDeadlineReminderJob };
