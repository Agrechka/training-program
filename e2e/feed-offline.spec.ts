import { expect, test } from '@playwright/test';
import { signUp } from './helpers.ts';

// Report 60a161f2: a feed that can't load on a dropped connection says so in words, and can be tried again.
test('a feed that fails to load says so plainly and can be tried again', async ({ page }) => {
  await signUp(page, `feedoff+${Date.now()}@example.com`);
  await page.route(/\/rest\/v1\/rpc\/activity/, (r) => r.abort('internetdisconnected'));
  await page.getByRole('button', { name: 'Friends' }).click();

  const alert = page.getByRole('alert');
  await expect(alert).toBeVisible();
  await expect(alert).not.toContainText(/TypeError|fetch/i);
  await expect(page.getByText('Nothing in your feed yet.')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/feed-offline.png' });

  await page.unroute(/\/rest\/v1\/rpc\/activity/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByText('Nothing in your feed yet.')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
});
