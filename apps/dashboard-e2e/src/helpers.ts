import { expect, Page } from '@playwright/test';

export const DEMO_PASSWORD = 'Demo123!';

export const ACCOUNTS = {
  hqOwner: 'owner@orbit.test',
  hqViewer: 'viewer@orbit.test',
  labsAdmin: 'admin@labs.test',
};

/** Logs in through the real login form and waits for the board to render. */
export async function login(
  page: Page,
  email: string,
  password: string = DEMO_PASSWORD
): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/board/);
}

export function taskCard(page: Page, title: string) {
  return page.locator('app-task-card', { hasText: title });
}
