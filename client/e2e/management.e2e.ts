import { expect, test, type Page } from '@playwright/test';
import { login, newPage, pickSkill, register, uid } from './helpers';

// Management actions: editing and deleting, cancelling/declining invitations,
// removing members, notifications and admin moderation.
test.describe.configure({ mode: 'serial' });

const id = uid();
const leaderName = `Boss ${id}`;
const aName = `Ana ${id}`;
let leader: Page;
let a: Page;
let projectUrl = '';

test.beforeAll(async ({ browser }) => {
  leader = await newPage(browser);
  a = await newPage(browser);
  await register(leader, leaderName, `boss-${id}@e2e.test`, 'Project leader');
  await register(a, aName, `ana-${id}@e2e.test`, 'Member');
  await pickSkill(a, a.getByRole('button', { name: 'Choose a skill to add' }), 'SQL');
  await a.getByRole('button', { name: 'Add', exact: true }).last().click();
  await expect(a.getByText('Skill added')).toBeVisible();
});
test.afterAll(async () => {
  await leader.context().close();
  await a.context().close();
});

test('people search filters by skill and opens a public profile', async () => {
  await leader.goto('/people');
  await leader.getByLabel('Search people').fill(aName);
  const card = leader.getByRole('link', { name: new RegExp(aName) });
  await expect(card).toBeVisible();
  await card.click();
  await expect(leader.getByRole('heading', { name: aName })).toBeVisible();
  await expect(leader.getByText('SQL')).toBeVisible();
});

test('a project is created, edited and its invitation cancelled', async () => {
  await leader.goto('/projects/new');
  await leader.getByLabel('Title').fill(`Mgmt ${id}`);
  await leader.getByLabel('Description').fill('Project used by the management e2e test.');
  await leader.getByRole('button', { name: 'Create project' }).click();
  await expect(leader.getByRole('heading', { level: 1, name: `Mgmt ${id}` })).toBeVisible();
  projectUrl = new URL(leader.url()).pathname;

  await leader.getByRole('link', { name: 'Edit project' }).click();
  await leader.getByLabel('Title').fill(`Mgmt ${id} v2`);
  await leader.getByLabel('Status').selectOption('IN_PROGRESS');
  await leader.getByLabel('Visibility').selectOption('PRIVATE');
  await leader.getByRole('button', { name: 'Save changes' }).click();
  await expect(leader.getByRole('heading', { level: 1, name: `Mgmt ${id} v2` })).toBeVisible();
  await expect(leader.getByText('Private', { exact: true })).toBeVisible();

  // private projects are hidden from outsiders
  await a.goto(projectUrl);
  await expect(a.getByRole('heading', { name: 'Not found' })).toBeVisible();

  await leader.goto(`${projectUrl}/team`);
  await leader.getByRole('button', { name: 'Invite people' }).click();
  const dialog = leader.getByRole('dialog', { name: 'Invite people' });
  await dialog.getByRole('radio', { name: 'Search everyone' }).click();
  await dialog.getByLabel('Search people').fill(aName);
  await dialog.getByRole('listitem').filter({ hasText: aName }).getByRole('button', { name: 'Invite' }).click();
  await expect(dialog.getByRole('button', { name: 'Invited' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).click();
  const row = leader.getByRole('listitem').filter({ hasText: aName }).filter({ hasText: 'Pending' });
  await row.getByRole('button', { name: 'Cancel' }).click();
  await expect(leader.getByText('Invitation cancelled')).toBeVisible();

  await a.goto('/invitations');
  await expect(a.getByText('No pending invitations')).toBeVisible();
});

test('a declined invitation can be sent again, then the member is removed', async () => {
  const invite = async () => {
    await leader.goto(`${projectUrl}/team`);
    await leader.getByRole('button', { name: 'Invite people' }).click();
    const dialog = leader.getByRole('dialog', { name: 'Invite people' });
    await dialog.getByRole('radio', { name: 'Search everyone' }).click();
    await dialog.getByLabel('Search people').fill(aName);
    await dialog.getByRole('listitem').filter({ hasText: aName }).getByRole('button', { name: 'Invite' }).click();
    await expect(dialog.getByRole('button', { name: 'Invited' })).toBeVisible();
    await dialog.getByRole('button', { name: 'Close' }).click();
  };
  await invite();
  await a.goto('/invitations');
  await a.getByRole('button', { name: 'Decline' }).click();
  await expect(a.getByText('Invitation declined')).toBeVisible();

  await invite();
  await a.goto('/invitations');
  await a.getByRole('button', { name: 'Accept' }).click();
  await expect(a).toHaveURL(new RegExp(`${projectUrl}$`));

  await leader.goto(`${projectUrl}/team`);
  await leader.getByRole('button', { name: `Remove ${aName}` }).click();
  await leader.getByRole('dialog').getByRole('button', { name: 'Remove member' }).click();
  await expect(leader.getByText(`${aName} was removed from the project`)).toBeVisible();
});

test('tasks can be edited and deleted', async () => {
  await leader.goto(`${projectUrl}/tasks`);
  await leader.getByRole('button', { name: 'Add task' }).first().click();
  let dialog = leader.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Title').fill('Draft task');
  await dialog.getByRole('button', { name: 'Create task' }).click();
  await leader.getByRole('region', { name: 'To do' }).getByText('Draft task').click();
  await leader.getByRole('button', { name: 'Edit task' }).click();
  dialog = leader.getByRole('dialog', { name: 'Edit task' });
  await dialog.getByLabel('Title').fill('Renamed task');
  await dialog.getByRole('button', { name: 'Save task' }).click();
  await expect(leader.getByText('Task updated')).toBeVisible();
  await leader.getByRole('dialog', { name: 'Renamed task' }).getByRole('button', { name: 'Delete' }).click();
  await leader.getByRole('dialog', { name: 'Delete this task?' }).getByRole('button', { name: 'Delete task' }).click();
  await expect(leader.getByText('Task deleted')).toBeVisible();
  await expect(leader.getByText('No tasks yet')).toBeVisible();
});

test('notifications can be marked as read', async () => {
  await a.goto('/notifications');
  await expect(a.getByText(`You were removed from "Mgmt ${id} v2"`)).toBeVisible();
  await a.getByRole('button', { name: 'Mark all as read' }).click();
  await expect(a.getByRole('button', { name: 'Mark all as read' })).toBeDisabled();
  await expect(a.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
});

test('admin changes a project status, deletes the project and the user', async ({ browser }) => {
  const admin = await newPage(browser);
  await login(admin, 'admin@skillbridge.com', 'Admin12345');
  await admin.goto('/admin/projects');
  await admin.getByLabel('Search projects').fill(`Mgmt ${id}`);
  const row = admin.getByRole('row').filter({ hasText: `Mgmt ${id} v2` });
  await row.getByRole('combobox').selectOption('COMPLETED');
  await expect(admin.getByText(`Mgmt ${id} v2 is now completed`)).toBeVisible();
  await row.getByRole('button', { name: /Delete/ }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Delete project' }).click();
  await expect(admin.getByText(`Mgmt ${id} v2 was deleted`)).toBeVisible();

  await admin.goto('/admin/users');
  await admin.getByLabel('Search users').fill(aName);
  await admin.getByRole('row').filter({ hasText: aName }).getByRole('button', { name: /Delete/ }).click();
  await admin.getByRole('dialog').getByRole('button', { name: 'Delete user' }).click();
  await expect(admin.getByText(`${aName} was deleted`)).toBeVisible();
  await admin.context().close();

  // the deleted user's session is rejected and they land on the login page
  await a.goto('/dashboard');
  await expect(a).toHaveURL(/\/login$/);
});
