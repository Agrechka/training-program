import { execFileSync } from 'node:child_process';
import { expect, test } from '@playwright/test';

const DB = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
const MAIL = 'http://127.0.0.1:54324';
const sql = (q: string) => execFileSync('psql', [DB, '-qtAc', q], { encoding: 'utf8' }).trim();

async function latestCode(email: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const list = await (await fetch(`${MAIL}/api/v1/search?query=to:${encodeURIComponent(email)}`)).json();
    const id = list.messages?.[0]?.ID;
    if (id) {
      const msg = await (await fetch(`${MAIL}/api/v1/message/${id}`)).json();
      const m = /(\d{6})/.exec(msg.Text ?? msg.HTML ?? '');
      if (m) return m[1];
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('no login code received');
}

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

  // Create the block (starter exercises) with a goal.
  await page.getByRole('button', { name: 'Create a block' }).click();
  await page.getByLabel('Goal of the block').fill('Send my 7C project');
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByRole('heading', { name: 'Send my 7C project' })).toBeVisible();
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
  await expect(page.getByText('11/11 done')).toBeVisible();
  await expect(page.getByText(/waiting to sync/)).toHaveCount(0);

  // A session comment on bouldering.
  await page.locator('.card', { hasText: 'Bouldering' }).first().locator('button.body').click();
  await page.getByRole('button', { name: 'Add comment' }).click();
  await page.getByLabel('Session comment').fill('Projected the 7C, fell at the last move twice');
  await page.getByRole('button', { name: 'Save', exact: true }).click();

  // Finish week → review with rules prefill.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await expect(page.getByRole('heading', { name: 'Week 1 review' })).toBeVisible();
  await expect(page.getByText('11 / 11')).toBeVisible();
  await expect(page.getByText('Projected the 7C, fell at the last move twice')).toBeVisible();
  const hang = page.locator('.card', { hasText: 'Max hangs' });
  await expect(hang.getByText('RPE 7: +1 kg')).toBeVisible();
  const pull = page.locator('.card', { hasText: 'Weighted pull-ups' });
  await expect(pull.getByText('RPE 6: +2 kg')).toBeVisible();

  // Override pull-ups by hand, then start week 2.
  await pull.getByLabel('kg').fill('19');
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of 5')).toBeVisible();
  await expect(page.locator('.card', { hasText: 'Max hangs' }).first().getByText('5×10s +11kg @20mm')).toBeVisible();
  await expect(page.locator('.card', { hasText: 'Weighted pull-ups' }).getByText('3×3 +19kg')).toBeVisible();

  // Database agrees: week 2 exists once, with both hang sessions.
  expect(sql(`select count(*) from public.week_items w join public.programs p on p.id = w.program_id
              join public.profiles pr on pr.id = p.user_id join auth.users u on u.id = pr.id
              where u.email = '${email}' and w.week_no = 2`)).toBe('11');
});

test('offline taps sync when the connection returns', async ({ page, context }) => {
  const email = `offline+${Date.now()}@example.com`;
  sql(`insert into public.allowed_emails (email) values ('${email}')`);
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(await latestCode(email));
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'Create a block' }).click();
  await page.getByLabel('Goal of the block').fill('Endurance base');
  await page.getByRole('button', { name: 'Start block' }).click();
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
