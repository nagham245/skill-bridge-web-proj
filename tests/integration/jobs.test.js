const { prisma, resetDb, userWithAgent, createProject, addMember, createUser } = require('../helpers');
const { sendDeadlineReminders } = require('../../src/jobs/deadlineReminders');

const HOUR = 3600000;
let project, member;
beforeEach(async () => {
  await resetDb();
  const { agent } = await userWithAgent({ role: 'LEADER' });
  project = await createProject(agent, { title: 'Reminder project' });
  member = await createUser();
  await addMember(project.id, member.id);
});
afterAll(() => prisma.$disconnect());

const task = (data) => prisma.task.create({ data: { projectId: project.id, title: 'Task', assignedToId: member.id, ...data } });

describe('deadline reminder job', () => {
  test('reminds assignees once about unfinished tasks due within 24 hours', async () => {
    await task({ title: 'Due soon', deadline: new Date(Date.now() + 5 * HOUR) });
    await task({ title: 'Done already', deadline: new Date(Date.now() + 5 * HOUR), status: 'DONE' });
    await task({ title: 'Next week', deadline: new Date(Date.now() + 100 * HOUR) });
    await task({ title: 'Overdue', deadline: new Date(Date.now() - 5 * HOUR) });
    await task({ title: 'Nobody', deadline: new Date(Date.now() + 5 * HOUR), assignedToId: null });

    expect(await sendDeadlineReminders()).toEqual({ checked: 1, sent: 1 });
    const notes = await prisma.notification.findMany({ where: { userId: member.id, type: 'TASK_DEADLINE' } });
    expect(notes).toHaveLength(1);
    expect(notes[0].message).toMatch(/"Due soon" in "Reminder project" is due/);
    expect(notes[0].link).toBe(`/projects/${project.id}/tasks`);

    expect(await sendDeadlineReminders()).toEqual({ checked: 0, sent: 0 });
  });

  test('skips completed or archived projects', async () => {
    await task({ deadline: new Date(Date.now() + 5 * HOUR) });
    await prisma.project.update({ where: { id: project.id }, data: { status: 'ARCHIVED' } });
    expect(await sendDeadlineReminders()).toEqual({ checked: 0, sent: 0 });
  });
});
