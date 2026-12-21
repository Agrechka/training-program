import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { createProgram, finishDeload, latestCode, MAIL, signUp, signUpWithBlock, sql, startFixedBlock, weekPassed } from './helpers.ts';

test('invite-only login, block setup, logging, finish week, start week 2', async ({ page }) => {
  const email = `athlete+${Date.now()}@example.com`;
  sql(`insert into public.allowed_emails (email) values ('${email}')`);
  await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE' });

  // A stranger is turned away.
  await page.goto('/');
  await page.getByLabel('Email').fill(`stranger+${Date.now()}@example.com`);
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText(/invite-only|not allowed|403|Signups not allowed/i).last()).toBeVisible();

  // Allow-listed athlete logs in with a typed code.
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(await latestCode(email));
  await page.getByRole('button', { name: 'Log in' }).click();

  // First, a name, started from the email; a taken one says so.
  await expect(page.getByRole('heading', { name: 'What should friends call you?' })).toBeVisible();
  const first = page.getByLabel('My name');
  await expect(first).toHaveValue(email.split('@')[0]);
  await page.screenshot({ path: 'test-results/g-name.png' });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('button', { name: 'Create a training program' })).toBeVisible();
  expect(sql(`select display_name from public.profiles where id = (select id from auth.users where email = '${email}')`)).toBe(email.split('@')[0]);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Create a training program' })).toBeVisible(); // not asked again
  // The home page welcomes me, with my picture on the right; a tap shows it big.
  const myName = email.split('@')[0];
  await expect(page.locator('.me strong')).toHaveText(`Welcome back, ${myName}`);
  // The line of the day sits under it, taken from the list in the app.
  const lines: string[] = ['quotes', 'holiday-quotes'].flatMap((f) => Object.values(JSON.parse(readFileSync(`app/src/lib/${f}.json`, 'utf8'))));
  expect(lines).toContain((await page.locator('.me + .quote').textContent())?.trim());
  await page.getByRole('button', { name: `See ${myName}’s picture` }).click();
  await expect(page.getByRole('dialog', { name: myName })).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page).not.toHaveURL(/profile/);
  await startFixedBlock(page, email, 'Send my 7C project');
  await expect(page.getByRole('button', { name: 'Training program Winter' })).toBeVisible(); // the goal is one tap away
  await expect(page.locator('section .top')).toContainText('Winter');
  await expect(page.getByText('Week 1 of 5')).toBeVisible();

  // Open a card, tap the RPE: done. Max hangs session 1 at RPE 7, everything else RPE 6.
  const cards = page.locator('.card');
  const n = await cards.count();
  expect(n).toBe(11); // 2 hangs + pull-ups + 2 boulder + rope + 2 run + 3 stretch
  for (let i = 0; i < n; i++) {
    const name = await cards.nth(i).locator('strong').first().innerText();
    await cards.nth(i).locator('button.body').click();
    await cards.nth(i).getByRole('button', { name: name === 'Max hangs' ? 'RPE 7' : 'RPE 6', exact: true }).click();
  }
  await expect(page.getByText('Every exercise done')).toBeVisible();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);

  // A session comment on bouldering.
  // The card stayed open after the RPE.
  const boulder = page.locator('.card', { hasText: 'Bouldering' }).first();
  await boulder.getByRole('button', { name: 'Numbers & note' }).or(boulder.getByRole('button', { name: 'Add note' })).click();
  await boulder.getByLabel('Session note').fill('Projected the 7C, fell at the last move twice');
  await expect(boulder.getByText('Saved', { exact: true })).toBeVisible(); // by itself

  // Finish week → review with rules prefill.
  await weekPassed(page, 7);
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(page.getByRole('heading', { name: 'Week 1 review' })).toBeVisible();
  await expect(page.getByText('11 / 11')).toBeVisible();
  await expect(page.getByText('Projected the 7C, fell at the last move twice')).toBeVisible();
  const hang = page.locator('.card', { hasText: 'Max hangs' });
  await expect(hang.getByText('RPE 7: +2 kg')).toBeVisible();
  const pull = page.locator('.card', { hasText: 'Weighted pull-ups' });
  await expect(pull.getByText('RPE 6: +2 kg')).toBeVisible();

  // Override pull-ups by hand, then start week 2.
  await pull.getByLabel('kg', { exact: true }).fill('19');
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText('Week 2 of 5')).toBeVisible();
  await expect(page.locator('.card', { hasText: 'Max hangs' }).first().getByText('5×10s +12kg @20mm')).toBeVisible();
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' }).getByText('3×3 +19kg')).toBeVisible();
  // Opened, a card says why its target changed.
  const hang2 = page.locator('.card', { hasText: 'Max hangs' }).first();
  await hang2.locator('button.body').click();
  await expect(hang2.getByText('+2 kg since last week (RPE 7)', { exact: true })).toBeVisible();

  // Database agrees: week 2 exists once, with both hang sessions.
  expect(sql(`select count(*) from public.week_items w join public.programs p on p.id = w.program_id
              join public.profiles pr on pr.id = p.user_id join auth.users u on u.id = pr.id
              where u.email = '${email}' and w.week_no = 2`)).toBe('11');
});

test('offline taps sync when the connection returns', async ({ page, context }) => {
  const email = `offline+${Date.now()}@example.com`;
  await signUpWithBlock(page, email, 'Endurance base');
  await expect(page.getByText('Week 1 of 5')).toBeVisible();

  await context.setOffline(true);
  await page.locator('.card').first().locator('button.body').click();
  await page.locator('.card').first().getByRole('button', { name: 'RPE 8', exact: true }).click();
  await expect(page.getByText(/1 log waiting to sync/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Sync logs to finish the week' })).toBeDisabled();

  await context.setOffline(false);
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByText('⏳')).toHaveCount(0);
  expect(sql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}'`)).toBe('1');
});

test('every block ends with the same deload week', async ({ page }) => {
  const email = `deload+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUp(page, email);
  await createProgram(page, 'Bouldering', 'Goal');
  const deload = page.getByTestId('deload');
  await expect(deload).toHaveText('Week 5 is your deload week. Light and fun, with no expectations, so you start the next block fresh.');
  await expect(page.getByText('No pressure climbing')).toHaveCount(0); // its exercises aren't listed: they can't be changed
  await deload.scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'test-results/d-new.png' });
  await page.getByLabel('Weeks').fill('1');
  await expect(deload).toContainText('Week 2 is your deload week.');
  await page.getByRole('button', { name: '+ Add exercise' }).click();
  await page.getByLabel('Search exercises').fill('Board session');
  await page.getByRole('button', { name: /^Board session/ }).click();
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText('Week 1 of 1')).toBeVisible();

  await weekPassed(page, 7);

  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(page.getByRole('heading', { name: 'Next: your deload week' })).toBeVisible();
  await page.screenshot({ path: 'test-results/d-review.png' });
  await page.getByRole('button', { name: 'Start deload week' }).click();
  await weekPassed(page);
  const card = page.locator('section').first();
  await expect(card.getByRole('heading', { name: 'Deload', exact: true })).toBeVisible(); // one line, like the other weeks
  await expect(card.locator('.when')).toHaveText('After general fitness');
  await expect(card.getByText(/Light and fun/)).toBeHidden(); // behind the i
  await card.getByRole('button', { name: 'About the deload week' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Deload week' })).toBeVisible();
  await expect(page.getByRole('dialog')).toContainText('Light and fun, with no expectations, so you start the next block fresh.');
  await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
  await expect(page.getByText('7 exercises left', { exact: true })).toBeVisible();
  await expect(page.locator('section').first().getByText('of 3 h 45')).toBeVisible();
  await page.locator('section').first().screenshot({ path: 'test-results/d-week.png' });
  // It starts the same for everyone, and can be changed: this week only, without "End block".
  await page.getByRole('button', { name: 'Edit week' }).click();
  await expect(page.getByRole('heading', { name: 'Edit deload week' })).toBeVisible();
  await expect(page.getByText('Only this week: keep it light.')).toBeVisible();
  await page.getByRole('button', { name: /^Remove Easy run/ }).click();
  await page.locator('[data-ex]', { hasText: 'Easy run' }).getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(page.getByRole('button', { name: 'End block' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Delete block' })).toBeVisible();
  await page.screenshot({ path: 'test-results/d-edit.png', fullPage: true });
  await page.getByRole('button', { name: 'Save this week' }).click();
  await expect(page.getByText('5 exercises left', { exact: true })).toBeVisible(); // 2 easy runs fewer
  await expect(page.getByText('Easy run')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Deload', exact: true })).toBeVisible();
  const fun = page.locator('.card', { hasText: 'No pressure climbing' }).first();
  await fun.locator('button.body').click();
  await expect(fun.getByText(/Just have fun/)).toBeVisible();
  await fun.getByRole('button', { name: 'RPE 3', exact: true }).click();
  await expect(page.getByText('4 exercises left', { exact: true })).toBeVisible();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
  await finishDeload(page);

  // The next block copies the training, not the deload.
  await page.getByRole('button', { name: 'Create a strength block' }).click();
  await page.getByRole('button', { name: 'Copy my last block' }).click();
  await expect(page.locator('[data-ex]', { hasText: 'Board session' })).toBeVisible();
  await expect(page.locator('[data-ex]', { hasText: 'No pressure climbing' })).toHaveCount(0);
  await expect(page.locator('[data-ex]', { hasText: 'Mobility' })).toHaveCount(1);
  await expect(page.locator('[data-ex]', { hasText: 'Mobility' })).toContainText('2× a week');
  expect(errors).toEqual([]);
});

test('every tab fills the screen, also while loading, so the menu bar stays put', async ({ page }) => {
  await signUp(page, `tall+${Date.now()}@example.com`);
  const tabs = ['My week', 'LogBook', 'Exercises', 'Friends', 'Profile'];
  for (const name of [...tabs, ...tabs]) {
    await page.getByRole('button', { name, exact: true }).click();
    const room = () => page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    expect(await room()).toBeGreaterThan(0); // loading
    await expect(page.getByText('Loading…')).toHaveCount(0);
    expect(await room()).toBeGreaterThan(0);
    // Each screen draws its own menu bar: between two screens there's a moment without one, so wait for it.
    await expect.poll(async () => { const box = await page.locator('nav').boundingBox(); return box && Math.round(box.y + box.height); })
      .toBe(page.viewportSize()!.height);
  }
});
