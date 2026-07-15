import { expect, test } from '@playwright/test';
import { ACCOUNTS, login } from './helpers';

test.describe('authentication', () => {
  test('rejects the board when signed out', async ({ page }) => {
    await page.goto('/board');
    await expect(page).toHaveURL(/\/login/);
  });

  test('signs in and lands on the board', async ({ page }) => {
    await login(page, ACCOUNTS.hqOwner);
    await expect(page.getByText('Orbit HQ')).toBeVisible();
    await expect(page.getByRole('button', { name: 'New task' })).toBeVisible();
  });

  test('shows a generic error on bad credentials', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(ACCOUNTS.hqOwner);
    await page.getByLabel('Password').fill('wrong-password');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password');
    await expect(page).toHaveURL(/\/login/);
  });

  test('persists the session across a reload', async ({ page }) => {
    await login(page, ACCOUNTS.hqOwner);
    await page.reload();
    await expect(page).toHaveURL(/\/board/);
    await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible();
  });

  test('signs out back to the login page', async ({ page }) => {
    await login(page, ACCOUNTS.hqOwner);
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/board');
    await expect(page).toHaveURL(/\/login/);
  });
});
