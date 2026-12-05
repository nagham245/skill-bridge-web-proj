import { expect, test, type Page } from '@playwright/test';
import { newPage, pickSkill, register, uid } from './helpers';

// The four presentation features end to end, against the real API and Socket.IO:
// recommendations, request to join, task comments with @mentions, global search (Ctrl+K),
// plus the dark/light theme toggle.
test.describe.configure({ mode: 'serial' });

const id = uid();
const leaderName = `Lead ${id}`;
const memberName = `Memb ${id}`;
const projectTitle = `Feature Project ${id}`;
const taskTitle = `Feature task ${id}`;
let leader: Page;
let member: Page;
let projectId = 0;
let taskId = 0;

test.beforeAll(async ({ browser }) => {
  leader = await newPage(browser);
  member = await newPage(browser);
});
test.afterAll(async () => {
  await leader.context().close();
  await member.context().close();
});

test('setup: a leader with a React project and a member with React', async () => {
  await register(leader, leaderName, `lead-${id}@e2e.test`, 'Project leader');
  await register(member, memberName, `memb-${id}@e2e.test`, 'Member');
  await pickSkill(member, member.getByRole('button', { name: 'Choose a skill to add' }), 'React');
  await member.getByRole('button', { name: 'Add', exact: true }).last().click();
  await expect(member.getByText('Skill added')).toBeVisible();

  const skills = await (await leader.request.get('/api/v1/skills?search=React')).json();
  const react = skills.data.skills.find((s: { name: string }) => s.name === 'React');
  const created = await leader.request.post('/api/v1/projects', {
    data: { title: projectTitle, description: 'Created by the features end-to-end test.', skills: [{ skillId: react.id, requiredLevel: 'BEGINNER' }] },
  });
  expect(created.status()).toBe(201);
  projectId = (await created.json()).data.project.id;
  const task = await leader.request.post(`/api/v1/projects/${projectId}/tasks`, { data: { title: taskTitle, priority: 'HIGH' } });
  taskId = (await task.json()).data.task.id;
});

test('the member sees the project recommended and asks to join', async () => {
  await member.goto('/dashboard');
  const card = member.getByRole('listitem').filter({ hasText: projectTitle });
  await expect(card.getByText('100% match')).toBeVisible();
  await card.getByRole('button', { name: 'Ask to join' }).click();
  const dialog = member.getByRole('dialog', { name: 'Ask to join' });
  await dialog.getByLabel('Message to the leader').fill('I know React well.');
  await dialog.getByRole('button', { name: 'Send request' }).click();
  await expect(member.getByText('Request sent').first()).toBeVisible();

  // a second request is refused by the API
  const again = await member.request.post(`/api/v1/projects/${projectId}/join-requests`, { data: {} });
  expect(again.status()).toBe(409);

  await member.goto('/invitations');
  const row = member.getByRole('listitem').filter({ hasText: projectTitle });
  await expect(row.getByText('Pending')).toBeVisible();
});

test('the leader accepts the request and the member joins', async () => {
  await leader.goto(`/projects/${projectId}/team`);
  const req = leader.getByRole('listitem').filter({ hasText: memberName }).filter({ hasText: 'I know React well.' });
  await expect(req.getByText('100% match')).toBeVisible();
  await req.getByRole('button', { name: 'Accept' }).click();
  await expect(leader.getByText(`${memberName} joined the team`)).toBeVisible();

  await member.goto(`/projects/${projectId}`);
  await expect(member.getByText('Member', { exact: true }).first()).toBeVisible();
  await expect(member.getByRole('link', { name: 'Tasks', exact: true })).toBeVisible();
});

test('the member comments on a task and mentions the leader', async () => {
  await member.goto(`/projects/${projectId}/tasks/${taskId}`);
  const dialog = member.getByRole('dialog', { name: taskTitle });
  await expect(dialog.getByText('No comments yet')).toBeVisible();
  const box = dialog.getByLabel('Write a comment');
  await box.click();
  await box.pressSequentially('Started on this. @Lead');
  await member.getByRole('listbox', { name: 'Mention a teammate' }).getByRole('option', { name: new RegExp(leaderName) }).click();
  await box.pressSequentially('can you review it?');
  await dialog.getByRole('button', { name: 'Post comment' }).click();
  await expect(dialog.getByText(`@${leaderName}`)).toBeVisible();
  await expect(box).toHaveValue('');

  await leader.goto('/notifications');
  await expect(leader.getByText(`${memberName} mentioned you on "${taskTitle}"`)).toBeVisible();
  await leader.getByRole('listitem').filter({ hasText: `mentioned you on "${taskTitle}"` }).getByRole('button', { name: 'Open' }).click();
  await expect(leader.getByRole('dialog', { name: taskTitle }).getByText('can you review it?')).toBeVisible();
});

test('global search opens with Ctrl+K and navigates', async () => {
  await leader.goto('/dashboard');
  await expect(leader.getByRole('heading', { level: 1 })).toBeVisible();
  await leader.keyboard.press('Control+k');
  const palette = leader.getByRole('dialog', { name: 'Search SkillBridge' });
  await expect(palette).toBeVisible();
  await palette.getByLabel('Search').fill(taskTitle);
  await expect(palette.getByRole('option', { name: new RegExp(taskTitle) })).toBeVisible();
  await leader.keyboard.press('Enter');
  await expect(leader).toHaveURL(new RegExp(`/projects/${projectId}/tasks/${taskId}$`));

  await leader.keyboard.press('Escape');
  await expect(leader.getByRole('dialog', { name: taskTitle })).toHaveCount(0);
  await leader.keyboard.press('Control+k');
  await palette.getByLabel('Search').fill(memberName);
  await palette.getByRole('option', { name: new RegExp(memberName) }).click();
  await expect(leader).toHaveURL(/\/users\/\d+$/);
});

test('the theme toggle switches to light mode and remembers it', async () => {
  await leader.goto('/dashboard');
  await leader.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(leader.locator('html')).toHaveAttribute('data-theme', 'light');
  await leader.reload();
  await expect(leader.locator('html')).toHaveAttribute('data-theme', 'light');
  await leader.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(leader.locator('html')).not.toHaveAttribute('data-theme', 'light');
});
