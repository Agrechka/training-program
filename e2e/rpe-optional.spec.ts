import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

// A problem report (2026-12-16): without "Suggest next week's target", the RPE shouldn't be required.
test('the RPE is optional when the app doesn’t suggest next week’s target', async ({ page }) => {
  const email = `rpe+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Send my 7C project');
  const card = (name: string) => page.locator('.card', { hasText: name });
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  const logs = () => sql(`select string_agg(e.name || ':' || l.done || ':' || coalesce(l.rpe::text, '-'), ',' order by e.name, l.logged_at)
    from public.logs l join public.exercises e on e.id = l.exercise_id join auth.users u on u.id = l.user_id where u.email = '${email}'`);

  // Running doesn't suggest a target: one tap on Done, no RPE.
  const run = card('Running').first();
  await run.locator('button.body').click();
  await expect(run.getByText('How hard was it? (optional)')).toBeVisible();
  await run.screenshot({ path: 'test-results/rpe-optional-open.png' });
  await run.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(run.locator('.rpe')).toHaveText('Done');
  await synced();
  expect(logs()).toBe('Running:true:-');

  // With numbers and a note, Save works without an RPE too.
  const run2 = card('Running').nth(1);
  await run2.locator('button.body').click();
  await run2.getByRole('button', { name: 'Numbers & note' }).click();
  await run2.getByLabel('min').fill('40');
  await run2.getByRole('button', { name: 'Save' }).click();
  await synced();
  expect(logs()).toBe('Running:true:-,Running:true:-');
  await page.screenshot({ path: 'test-results/rpe-optional.png' });

  // Pull-ups suggest a target: still asks for an RPE.
  const pull = card('Weighted pull-ups').first();
  await pull.locator('button.body').click();
  await expect(pull.getByText('How hard was it?', { exact: true })).toBeVisible();
  await expect(pull.getByRole('button', { name: 'Done', exact: true })).toHaveCount(0);
  await pull.getByRole('button', { name: 'Numbers & note' }).click();
  await expect(pull.getByRole('button', { name: 'Save' })).toBeDisabled();

  // The LogBook shows it as done, without "RPE null".
  await page.getByRole('button', { name: 'LogBook', exact: true }).click();
  await expect(page.getByText('RPE null')).toHaveCount(0);
});
