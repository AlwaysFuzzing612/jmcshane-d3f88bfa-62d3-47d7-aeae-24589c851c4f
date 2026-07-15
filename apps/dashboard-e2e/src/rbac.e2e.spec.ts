import { expect, test } from '@playwright/test';
import { ACCOUNTS, login, taskCard } from './helpers';

test.describe('role-based access in the UI', () => {
  test('a viewer sees a read-only board', async ({ page }) => {
    await login(page, ACCOUNTS.hqViewer);

    // Read access is intact.
    await expect(page.getByText('Quarterly access review')).toBeVisible();

    // No mutation affordances are rendered for a viewer.
    await expect(page.getByRole('button', { name: 'New task' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Audit log' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Edit task' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Delete task' })).toHaveCount(0);
  });

  test('the API rejects a forged write from a viewer session', async ({
    page,
    request,
  }) => {
    await login(page, ACCOUNTS.hqViewer);
    const token = await page.evaluate(() =>
      localStorage.getItem('taskhive.token')
    );

    const response = await request.post('http://localhost:3000/api/tasks', {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: 'forged by viewer' },
    });
    expect(response.status()).toBe(403);
  });

  test('an owner can open the audit log and see entries', async ({ page }) => {
    await login(page, ACCOUNTS.hqOwner);
    await page.getByRole('button', { name: 'Audit log' }).click();
    await expect(page.getByRole('heading', { name: 'Audit log' })).toBeVisible();
    await expect(page.locator('aside li').first()).toBeVisible();
  });

  test('org scoping keeps a Labs admin from seeing HQ-only tasks', async ({
    page,
  }) => {
    await login(page, ACCOUNTS.labsAdmin);
    // A Labs-only task is visible.
    await expect(taskCard(page, 'Prototype sensor calibration rig')).toBeVisible();
    // An HQ-only task is not.
    await expect(taskCard(page, 'Draft on-call rotation')).toHaveCount(0);
  });
});
