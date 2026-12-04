import { expect, type Browser, type Page } from '@playwright/test';

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export async function login(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/(dashboard|admin)/);
}

export async function register(page: Page, name: string, email: string, role: 'Member' | 'Project leader') {
  await page.goto('/register');
  await page.getByRole('radio', { name: new RegExp(role) }).click();
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill('Passw0rd!23');
  await page.getByLabel('Confirm password').fill('Passw0rd!23');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/profile\/edit\?welcome=1/);
}

export async function newPage(browser: Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  return ctx.newPage();
}

/** Picks a skill in a SkillPicker opened by `trigger`. */
export async function pickSkill(page: Page, trigger: ReturnType<Page['getByRole']>, skill: string) {
  await trigger.click();
  await page.getByLabel('Search skills').fill(skill);
  await page.getByRole('option', { name: skill, exact: true }).click();
}
