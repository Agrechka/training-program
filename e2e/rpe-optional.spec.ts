import { expect, test } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

// A problem report (2026-12-16): the RPE is only required when next week's target follows it ("Adaptive").
test('the RPE is optional unless the exercise is adaptive', async ({ page }) => {
  const email = `rpe+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Send my 7C project');
  const card = (name: string) => page.locator('.card', { hasText: name });
  // Passes at once if the log isn't queued yet: what's in the database is polled after it (GitHub's runner is slower).
  const synced = () => expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  const logs = () => sql(`select string_agg(e.name || ':' || l.done || ':' || coalesce(l.rpe::text, '-'), ',' order by e.name, l.logged_at)
    from public.logs l join public.exercises e on e.id = l.exercise_id join auth.users u on u.id = l.user_id where u.email = '${email}'`);

  // Running doesn't suggest a target: one tap on its circle logs it, without opening it.
  const run = card('Running').first();
  await run.screenshot({ path: 'test-results/rpe-optional-circle.png' });
  await run.getByRole('button', { name: 'Mark Running done' }).click();
  await expect(run.locator('.rpe')).toHaveText('Done');
  await expect(run.getByText('How hard was it?')).toHaveCount(0); // stayed closed
  await synced();
  await expect.poll(logs).toBe('Running:true:-');

  // Opened, the RPE can still be added.
  await run.locator('button.body').click();
  await expect(run.getByText('How hard was it? (optional)')).toBeVisible();
  await run.screenshot({ path: 'test-results/rpe-optional-open.png' });
  await run.getByRole('button', { name: 'RPE 5', exact: true }).click();
  await expect(run.locator('.rpe')).toHaveText('RPE 5');
  await synced();
  await expect.poll(logs).toBe('Running:true:5');

  // Numbers typed aren't "done": they stay on this phone, also through a reload, until the circle (owner, 2026-12-21).
  const run2 = card('Running').nth(1);
  await run2.locator('button.body').click();
  await run2.getByRole('button', { name: 'Numbers & note' }).click();
  await run2.getByLabel('min', { exact: true }).fill('40');
  await page.waitForTimeout(1500);
  expect(logs()).toBe('Running:true:5');
  await run2.locator('button.body').click(); // closed
  await expect(run2.getByText('Not logged yet')).toBeVisible();
  await expect(run2.getByText(/40 min/)).toBeVisible(); // what was typed, not the plan
  await page.screenshot({ path: 'test-results/rpe-optional.png' });
  await page.reload();
  await expect(card('Running').nth(1).getByText('Not logged yet')).toBeVisible();
  await card('Running').nth(1).getByRole('button', { name: 'Mark Running done' }).click(); // the closed circle logs the numbers typed
  await synced();
  await expect.poll(logs).toBe('Running:true:5,Running:true:-');
  expect(sql(`select string_agg(coalesce(l.actual_minutes::text, '-'), ',' order by l.logged_at) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}'`)).toContain('40');
  await expect(card('Running').nth(1).getByText('Not logged yet')).toHaveCount(0);
  // A climbing session: its time is behind "Time & note", not a plain "Add note" (owner, 2026-12-21).
  const climb = card('Bouldering').first();
  await climb.locator('button.body').click();
  await climb.getByRole('button', { name: 'Time & note' }).click();
  await expect(climb.getByLabel('min', { exact: true })).toBeVisible();
  await climb.locator('button.body').click();

  // Pull-ups suggest a target: still asks for an RPE.
  const pull = card('Weighted pull-ups').first();
  await pull.locator('button.body').click();
  await expect(pull.getByText('How hard was it?', { exact: true })).toBeVisible();
  // The circle says so, quietly, until a number is chosen.
  const needs = pull.getByText('Adaptive exercises require an RPE');
  await expect(needs).toHaveCount(0);
  await pull.getByRole('button', { name: 'Mark Weighted pull-ups done' }).click();
  await expect(needs).toBeVisible();
  await page.waitForTimeout(300); // faded in
  await pull.screenshot({ path: 'test-results/adaptive-note.png' });
  expect(logs()).toBe('Running:true:5,Running:true:-');
  await pull.getByRole('button', { name: 'Numbers & note' }).click();
  await pull.getByLabel('kg', { exact: true }).fill('20');
  await page.waitForTimeout(1000);
  expect(logs()).toBe('Running:true:5,Running:true:-'); // adaptive: the numbers wait for the RPE
  await pull.getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(needs).toHaveCount(0);
  // The RPE logs it at once, with the numbers typed before it.
  await expect(pull.locator('.rpe')).toHaveText('RPE 8');
  await synced();
  await expect.poll(logs).toBe('Running:true:5,Running:true:-,Weighted pull-ups:true:8');
  expect(sql(`select actual_added_kg::float from public.logs l join public.exercises e on e.id = l.exercise_id join auth.users u on u.id = l.user_id where u.email = '${email}' and e.name = 'Weighted pull-ups'`)).toBe('20');

  // Skipping one that asked for an RPE: the note goes too, also when it's opened again.
  const hang = card('Max hangs').first();
  await hang.locator('button.body').click();
  await hang.getByRole('button', { name: 'Mark Max hangs done' }).click();
  const hangNeeds = hang.getByText('Adaptive exercises require an RPE');
  await expect(hangNeeds).toBeVisible();
  await hang.getByRole('button', { name: 'Skip', exact: true }).click();
  await expect(hangNeeds).toHaveCount(0);
  await hang.locator('button.body').click();
  await expect(hangNeeds).toHaveCount(0);
  await hang.locator('button.body').click();

  // The LogBook shows it as done, without "RPE null".
  await page.getByRole('button', { name: 'LogBook', exact: true }).click();
  await expect(page.locator('.rpe', { hasText: 'Done' })).toHaveCount(1);
  await expect(page.locator('.rpe', { hasText: 'RPE 5' })).toHaveCount(1);
  await expect(page.locator('.rpe', { hasText: 'RPE 8' })).toHaveCount(1);
  await expect(page.getByText('RPE null')).toHaveCount(0);

  // "Last log" only counts what has an RPE: with the first run cleared, the run without one isn't shown.
  await page.getByRole('button', { name: 'My week', exact: true }).click();
  const run1 = card('Running').first();
  await run1.locator('button.body').click();
  await expect(run1.getByRole('note', { name: 'Last log' })).toHaveCount(0); // its own week has nothing before it
  await run1.getByRole('button', { name: 'Clear', exact: true }).click();
  await run1.locator('button.body').click();
  await expect(run1.getByText('How hard was it?')).toBeVisible();
  await expect(run1.getByRole('note', { name: 'Last log' })).toHaveCount(0); // the 40 min run has no RPE
});
