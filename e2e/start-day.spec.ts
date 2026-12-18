import { expect, test } from '@playwright/test';
import { createProgram, signUp } from './helpers.ts';

// Every week, and every block after it, starts on the first block's weekday: the Editor suggests a Monday
// (decision 2026-12-18-start-on-a-monday).
test('a new training program suggests starting on Monday, and says why', async ({ page }) => {
  const email = `startday+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-18T10:00')); // a Friday
  await signUp(page, email);
  await createProgram(page, 'Bouldering', 'Goal');
  const start = page.getByRole('group', { name: 'Start' });
  await expect(start.getByRole('button', { name: 'Monday 21 December' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('weekday')).toHaveText('Every week and block starts on a Monday.');
  await page.screenshot({ path: 'test-results/start-day-monday.png', fullPage: true });

  await start.getByRole('button', { name: 'Today Friday' }).click();
  await expect(page.getByTestId('weekday')).toHaveText('Every week and block starts on a Friday.');
  await start.getByRole('button', { name: 'Other day' }).click();
  await page.getByLabel('Start date').fill('2026-12-22');
  await expect(page.getByTestId('weekday')).toHaveText('Every week and block starts on a Tuesday.');
  await page.screenshot({ path: 'test-results/start-day-other.png', fullPage: true });

  // Back to Monday: the block waits for it, and can be planned meanwhile.
  await start.getByRole('button', { name: 'Monday 21 December' }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 starts Monday 21 December')).toBeVisible();
  await page.screenshot({ path: 'test-results/start-day-waiting.png', fullPage: true });
});

test('on a Monday, today is the suggestion', async ({ page }) => {
  const email = `startday2+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  await page.clock.setFixedTime(new Date('2026-12-21T10:00'));
  await signUp(page, email);
  await createProgram(page, 'Bouldering', 'Goal');
  const start = page.getByRole('group', { name: 'Start' });
  await expect(start.getByRole('button')).toHaveCount(2);
  await expect(start.getByRole('button', { name: 'Today Monday' })).toHaveAttribute('aria-pressed', 'true');
});
