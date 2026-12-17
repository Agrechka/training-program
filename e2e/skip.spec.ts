import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

test('a skipped exercise can be brought back', async ({ page }) => {
  const email = `skip+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Goal');
  const card = page.locator('.card', { hasText: 'Weighted pull-ups' });
  const logs = () => sql(`select count(*) from public.logs where user_id = (select id from auth.users where email = '${email}')`);
  await card.locator('button.body').click();
  await expect(card.getByRole('button', { name: 'Undo skip' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(card).toContainText('skipped');
  await expect.poll(logs).toBe('1');

  await card.locator('button.body').click();
  await expect(card.getByRole('button', { name: 'Skip', exact: true })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Clear' })).toHaveCount(0);
  await card.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/s-skipped.png' });
  await card.getByRole('button', { name: 'Undo skip' }).click();
  await expect(card).not.toContainText('skipped');
  await expect.poll(logs).toBe('0');

  // Back to normal, also after a reload: it can be logged.
  await page.reload();
  await card.locator('button.body').click();
  await card.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(card).toContainText('RPE 7');
  await expect.poll(logs).toBe('1');
});
