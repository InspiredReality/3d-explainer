import { expect, test } from '@playwright/test';

test('load, switch customers, step through a lesson', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Customer-adaptive training demo' })).toBeVisible();
  await expect(page.getByText('Step 1 of 9')).toBeVisible();
  await expect(page.getByText('Identical to the baseline.')).toBeVisible();

  await page.getByRole('radio', { name: 'Demo Bank (fictional)' }).click();
  await expect(page.getByText('Step 1 of 13')).toBeVisible();
  await expect(page.getByText(/Assets are in PCI scope/)).toBeVisible();

  await page.getByRole('radio', { name: 'Demo SaaS (fictional)' }).click();
  await expect(page.getByText('Step 1 of 10')).toBeVisible();
  await expect(page.getByText('stale-change')).toBeVisible();
  await expect(page.getByText('dropped-extension')).toBeVisible();

  // Editing answers previews live; Reset restores the saved answers.
  await page.getByLabel('Servicenow').check();
  await expect(page.getByText(/Edited, preview only/)).toBeVisible();
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(page.getByText(/Edited, preview only/)).toHaveCount(0);

  // Step through the whole lesson.
  for (let i = 1; i < 10; i++) {
    await page.getByRole('button', { name: 'Next' }).click();
  }
  await expect(page.getByText('Step 10 of 10')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible();

  expect(errors).toEqual([]);
});
