import { expect, test, type Page } from '@playwright/test';
import { newPage, pickSkill, register, uid, login } from './helpers';

// One full story across roles, against the real API and Socket.IO:
// leader creates a project, invites a member, the member accepts, they work on a task,
// chat in real time, and leadership is handed over. Admin then manages the new user.
test.describe.configure({ mode: 'serial' });

const id = uid();
const leaderName = `Lea ${id}`;
const memberName = `Mem ${id}`;
const projectTitle = `E2E Project ${id}`;
let leader: Page;
let member: Page;
let projectUrl = '';

test.beforeAll(async ({ browser }) => {
  leader = await newPage(browser);
  member = await newPage(browser);
});
test.afterAll(async () => {
  await leader.context().close();
  await member.context().close();
});

test('a leader registers and sets up a profile with skills', async () => {
  await register(leader, leaderName, `lea-${id}@e2e.test`, 'Project leader');
  await expect(leader.getByText('Welcome to SkillBridge')).toBeVisible();
  await leader.getByLabel('Bio').fill('I lead the e2e project.');
  await leader.getByLabel('Availability').selectOption('PART_TIME');
  await leader.getByRole('button', { name: 'Save profile' }).click();
  await expect(leader.getByText('Profile saved')).toBeVisible();
  await pickSkill(leader, leader.getByRole('button', { name: 'Choose a skill to add' }), 'Python');
  await leader.getByRole('button', { name: 'Add', exact: true }).last().click();
  await expect(leader.getByText('Skill added')).toBeVisible();
  await leader.goto('/profile');
  await expect(leader.getByRole('heading', { name: leaderName })).toBeVisible();
  await expect(leader.getByText('Python').first()).toBeVisible();
});

test('a member registers, cannot create projects and adds a skill', async () => {
  await register(member, memberName, `mem-${id}@e2e.test`, 'Member');
  await pickSkill(member, member.getByRole('button', { name: 'Choose a skill to add' }), 'React');
  await member.getByLabel('Proficiency', { exact: true }).selectOption('ADVANCED');
  await member.getByRole('button', { name: 'Add', exact: true }).last().click();
  await expect(member.getByText('Skill added')).toBeVisible();
  await member.goto('/dashboard');
  await expect(member.getByRole('link', { name: 'New project' })).toHaveCount(0);
  await member.goto('/projects/new');
  await expect(member).toHaveURL(/\/forbidden$/);
  await member.goto('/admin');
  await expect(member).toHaveURL(/\/forbidden$/);
});

test('the leader creates a project with required skills (validation first)', async () => {
  await leader.goto('/projects/new');
  await leader.getByRole('button', { name: 'Create project' }).click();
  await expect(leader.getByText('At least 3 characters')).toBeVisible();
  await leader.getByLabel('Title').fill(projectTitle);
  await leader.getByLabel('Description').fill('A project created by the end-to-end test suite.');
  await leader.getByLabel('Category').fill('Testing');
  await leader.getByRole('button', { name: 'Add skill' }).click();
  await pickSkill(leader, leader.getByRole('button', { name: 'Choose a skill' }), 'React');
  await leader.getByLabel('Required level').selectOption('INTERMEDIATE');
  await leader.getByRole('button', { name: 'Create project' }).click();
  await expect(leader.getByRole('heading', { level: 1, name: projectTitle })).toBeVisible();
  await expect(leader.getByText('You lead this project')).toBeVisible();
  projectUrl = new URL(leader.url()).pathname;
});

test('the member finds the project with a 100% match but cannot open member tabs', async () => {
  await member.goto(`/projects?search=${encodeURIComponent(projectTitle)}`);
  const card = member.getByRole('link', { name: new RegExp(projectTitle) });
  await expect(card.getByText('100% match')).toBeVisible();
  await card.click();
  await expect(member.getByText('Joining is by invitation')).toBeVisible();
  await expect(member.getByRole('link', { name: 'Tasks', exact: true })).toHaveCount(0);
});

test('the leader invites the member, who is notified live and accepts', async () => {
  await member.goto('/dashboard'); // stays open to receive the live notification
  await leader.goto(`${projectUrl}/team`);
  await leader.getByRole('button', { name: 'Invite people' }).click();
  const dialog = leader.getByRole('dialog', { name: 'Invite people' });
  // the member has React, the required skill, so they are a suggested candidate
  await expect(dialog.getByText(memberName)).toBeVisible();
  await dialog.getByLabel('Message (optional)').fill('Join us!');
  await dialog.getByRole('listitem').filter({ hasText: memberName }).getByRole('button', { name: 'Invite' }).click();
  await expect(dialog.getByRole('button', { name: 'Invited' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(leader.getByText(memberName).last()).toBeVisible();

  // real-time: the bell and the toast update without reloading
  await expect(member.getByRole('button', { name: /Notifications, 1 unread/ })).toBeVisible();
  await member.getByRole('link', { name: /Invitations/ }).click();
  await expect(member.getByText('“Join us!”')).toBeVisible();
  await member.getByRole('button', { name: 'Accept' }).click();
  await expect(member).toHaveURL(new RegExp(`${projectUrl}$`));
  await expect(member.getByText('Member', { exact: true }).first()).toBeVisible();
  await expect(member.getByRole('link', { name: 'Tasks', exact: true })).toBeVisible();
});

test('the leader assigns a task and sees the member move it live', async () => {
  await leader.goto(`${projectUrl}/tasks`);
  await leader.getByRole('button', { name: 'Add task' }).first().click();
  const dialog = leader.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Title').fill('Build the login page');
  await dialog.getByLabel('Description').fill('Use the design system.');
  await dialog.getByLabel('Assignee').selectOption({ label: memberName });
  await dialog.getByLabel('Priority').selectOption('HIGH');
  const tomorrow = new Date(Date.now() + 36 * 3600_000);
  const pad = (n: number) => String(n).padStart(2, '0');
  await dialog.getByLabel('Deadline').fill(`${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T12:00`);
  await dialog.getByRole('button', { name: 'Create task' }).click();
  const todo = leader.getByRole('region', { name: 'To do' });
  await expect(todo.getByText('Build the login page')).toBeVisible();

  await member.goto('/tasks');
  const row = member.getByRole('listitem').filter({ hasText: 'Build the login page' });
  await expect(row).toBeVisible();
  await row.getByRole('combobox', { name: /Status of/ }).selectOption('IN_PROGRESS');

  // Socket.IO task:updated moves the card on the leader's open board
  await expect(leader.getByRole('region', { name: 'In progress' }).getByText('Build the login page')).toBeVisible();

  await leader.getByRole('region', { name: 'In progress' }).getByText('Build the login page').click();
  const detail = leader.getByRole('dialog', { name: 'Build the login page' });
  await expect(detail.getByText('Use the design system.')).toBeVisible();
  await detail.getByRole('radio', { name: 'Done' }).click();
  await expect(detail.getByRole('radio', { name: 'Done' })).toHaveAttribute('aria-checked', 'true');
  await detail.getByRole('button', { name: 'Close' }).click();
  await expect(leader.getByRole('region', { name: 'Done' }).getByText('Build the login page')).toBeVisible();
});

test('team chat delivers messages in real time both ways', async () => {
  await leader.goto(`${projectUrl}/messages`);
  await member.goto(`${projectUrl}/messages`);
  await expect(member.getByText('Live', { exact: true })).toBeVisible();
  await leader.getByLabel('Message', { exact: true }).fill(`Hello from the leader ${id}`);
  await leader.keyboard.press('Enter');
  await expect(member.getByText(`Hello from the leader ${id}`)).toBeVisible();
  await member.getByLabel('Message', { exact: true }).fill(`Hi leader ${id}`);
  await member.getByRole('button', { name: 'Send message' }).click();
  await expect(leader.getByText(`Hi leader ${id}`)).toBeVisible();
});

test('uploads show an unavailable state when file storage is not configured', async () => {
  await member.goto(`${projectUrl}/files`);
  await expect(member.getByText('No files yet')).toBeVisible();
  await member.getByLabel('Choose a file').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  // With Cloudinary configured the file is listed; without it the server answers 503.
  await expect(member.getByText('Uploads are unavailable').or(member.getByRole('link', { name: 'notes.txt' }))).toBeVisible();
});

test('project analytics shows progress and team performance to the leader', async () => {
  await leader.goto(`${projectUrl}/analytics`);
  await expect(leader.getByText('100%').first()).toBeVisible();
  await expect(leader.getByRole('heading', { name: 'Team performance' })).toBeVisible();
  await expect(leader.getByRole('cell', { name: memberName })).toBeVisible();
});

test('leadership is transferred and the old leader can leave', async () => {
  await leader.goto(`${projectUrl}/team`);
  await leader.getByRole('listitem').filter({ hasText: memberName }).getByRole('button', { name: 'Make leader' }).click();
  await leader.getByRole('dialog').getByRole('button', { name: 'Transfer leadership' }).click();
  await expect(leader.getByText(`${memberName} now leads the project`)).toBeVisible();
  await expect(leader.getByRole('link', { name: 'Edit project' })).toHaveCount(0);

  await member.goto(projectUrl);
  await expect(member.getByText('You lead this project')).toBeVisible();

  await leader.goto(projectUrl);
  await leader.getByRole('button', { name: 'Leave' }).click();
  await leader.getByRole('dialog').getByRole('button', { name: 'Leave project' }).click();
  await expect(leader).toHaveURL(/\/projects\/mine$/);
});

test('an admin sees platform stats and promotes the new member', async ({ browser }) => {
  const admin = await newPage(browser);
  await login(admin, 'admin@skillbridge.com', 'Admin12345');
  await expect(admin).toHaveURL(/\/admin$/);
  await expect(admin.getByRole('heading', { name: 'Platform overview' })).toBeVisible();
  await admin.getByRole('link', { name: 'Users', exact: true }).click();
  await admin.getByLabel('Search users').fill(memberName);
  const row = admin.getByRole('row').filter({ hasText: memberName });
  await expect(row).toBeVisible();
  await row.getByRole('combobox').selectOption('LEADER');
  await admin.getByRole('dialog').getByRole('button', { name: 'Change role' }).click();
  await expect(admin.getByText(`${memberName} is now a leader`)).toBeVisible();

  await admin.getByRole('link', { name: 'Skill catalogue' }).click();
  await admin.getByLabel('Name').fill(`E2E skill ${id}`);
  await admin.getByLabel('Category').fill('Testing');
  await admin.getByRole('button', { name: 'Add skill' }).click();
  await expect(admin.getByText(`E2E skill ${id} added to the catalogue`)).toBeVisible();
  await admin.context().close();

  // the promoted user now gets leader navigation after their session refreshes
  await member.reload();
  await expect(member.getByRole('link', { name: 'New project' })).toBeVisible();
});

test('signing out ends the session', async () => {
  await member.getByRole('button', { name: new RegExp(memberName) }).click();
  await member.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(member).toHaveURL(/\/login$/);
  await member.goto('/dashboard');
  await expect(member).toHaveURL(/\/login$/);
});
