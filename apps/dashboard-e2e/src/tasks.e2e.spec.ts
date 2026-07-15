import { expect, test } from '@playwright/test';
import { ACCOUNTS, login, taskCard } from './helpers';

test.describe('task management', () => {
  test.beforeEach(async ({ page }) => {
    await login(page, ACCOUNTS.hqOwner);
  });

  test('creates a task and shows it on the board', async ({ page }) => {
    const title = `Draft release notes ${Date.now()}`;
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('Title').fill(title);
    await page.getByLabel('Description').fill('Cover the RBAC changes.');
    await page.getByRole('button', { name: 'Create task' }).click();

    await expect(taskCard(page, title)).toBeVisible();
  });

  test('edits an existing task', async ({ page }) => {
    const title = `Editable task ${Date.now()}`;
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Create task' }).click();
    await expect(taskCard(page, title)).toBeVisible();

    await taskCard(page, title).getByRole('button', { name: 'Edit task' }).click();
    const updated = `${title} (revised)`;
    await page.getByLabel('Title').fill(updated);
    await page.getByRole('button', { name: 'Save changes' }).click();

    await expect(taskCard(page, updated)).toBeVisible();
  });

  test('moves a task to Done by editing its status', async ({ page }) => {
    const title = `Finishable task ${Date.now()}`;
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Create task' }).click();
    await expect(taskCard(page, title)).toBeVisible();

    await taskCard(page, title).getByRole('button', { name: 'Edit task' }).click();
    // Scope to the dialog: the toolbar also has a "Status" control.
    const dialog = page.locator('app-task-dialog');
    await dialog.getByLabel('Status').selectOption('done');
    await Promise.all([
      page.waitForResponse(
        (res) => res.request().method() === 'PUT' && res.url().includes('/api/tasks/')
      ),
      page.getByRole('button', { name: 'Save changes' }).click(),
    ]);

    const doneColumn = page.getByTestId('column-done');
    await expect(doneColumn.getByText(title)).toBeVisible();
    const todoColumn = page.getByTestId('column-todo');
    await expect(todoColumn.getByText(title)).toHaveCount(0);
  });

  test('deletes a task', async ({ page }) => {
    const title = `Disposable task ${Date.now()}`;
    await page.getByRole('button', { name: 'New task' }).click();
    await page.getByLabel('Title').fill(title);
    await page.getByRole('button', { name: 'Create task' }).click();
    await expect(taskCard(page, title)).toBeVisible();

    page.on('dialog', (dialog) => dialog.accept());
    await taskCard(page, title).getByRole('button', { name: 'Delete task' }).click();

    await expect(taskCard(page, title)).toHaveCount(0);
  });

  test('filters tasks by search text', async ({ page }) => {
    await expect(page.getByText('Quarterly access review')).toBeVisible();
    await page.getByLabel('Search').fill('offsite');
    await expect(page.getByText('Book team offsite venue')).toBeVisible();
    await expect(page.getByText('Quarterly access review')).toHaveCount(0);
  });
});
