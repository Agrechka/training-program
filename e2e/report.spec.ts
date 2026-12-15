import { expect, test } from '@playwright/test';
import { signUp, sql } from './helpers.ts';

// A small red square, as a screenshot.
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGM4pq9PEmIY1TCqYfhqAADUQSQQ1CkboAAAAABJRU5ErkJggg==', 'base64');

test('a problem is reported in the app, with a few questions and a screenshot', async ({ page }) => {
  const t = Date.now();
  const email = `report+${t}@example.com`;
  await signUp(page, email);
  await page.goto('/#/profile');
  await page.getByRole('link', { name: 'Report a problem' }).click();
  await expect(page.getByRole('heading', { name: 'Report a problem' })).toBeVisible();
  // Not the founder: no list of everyone's reports.
  await expect(page.getByRole('link', { name: /Reported problems/ })).toHaveCount(0);

  const send = page.getByRole('button', { name: 'Send' });
  await expect(send).toBeDisabled();
  await page.getByLabel('What went wrong?').fill(`The weight didn’t save ${t}`);
  await page.getByRole('button', { name: 'Logging' }).click();
  await page.getByLabel('What did you expect instead?').fill('To see 12 kg');
  await page.getByRole('button', { name: 'Every time' }).click();
  // A damaged file says so, instead of waiting forever.
  await page.getByLabel('Add a screenshot').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await send.click();
  await expect(page.getByText('This image can’t be read. Try a JPEG or PNG.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Remove screenshot 1' }).click();
  await page.getByLabel('Add a screenshot').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByAltText('Screenshot 1')).toBeVisible();
  // An error the app ran into goes with it.
  await page.evaluate(() => setTimeout(() => { throw new Error('Boom for the test'); }));
  await page.getByText('Also sent, to help find the problem').click();
  await page.screenshot({ path: 'test-results/r-form.png', fullPage: true });
  await send.click();

  await expect(page.getByText('Thanks, it’s sent.')).toBeVisible();
  const mine = page.locator('.card', { hasText: `The weight didn’t save ${t}` });
  await expect(mine.getByText('Sent', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/r-sent.png' });
  const row = sql(`select r.place || '|' || r.expected || '|' || r.how_often || '|' || cardinality(r.screenshots) || '|' || (r.app_version is not null) || '|' || array_to_string(r.errors, ' ')
    from public.problem_reports r join auth.users u on u.id = r.user_id where u.email = '${email}'`);
  expect(row).toMatch(/^log\|To see 12 kg\|always\|1\|true\|.*Boom for the test/);
  expect(sql(`select count(*) from storage.objects o join auth.users u on split_part(o.name, '/', 1) = u.id::text where o.bucket_id = 'report-screenshots' and u.email = '${email}'`)).toBe('1');
});
