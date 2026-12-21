import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';

// DB_PORT, MAIL_PORT: a second local stack, so a new migration can be tested without touching the shared database.
export const DB = `postgresql://postgres:postgres@127.0.0.1:${process.env.DB_PORT ?? 54322}/postgres`;
export const MAIL = `http://127.0.0.1:${process.env.MAIL_PORT ?? 54324}`;
export const sql = (q: string) => execFileSync('psql', [DB, '-qtAc', q], { encoding: 'utf8' }).trim();

export async function latestCode(email: string): Promise<string> {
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

const STARTER = [
  { name: 'Max hangs', movement_key: 'max-hang', type: 'HANG', grip: 'half_crimp', sessions_per_week: 2, target: { sets: 5, seconds: 10, added_kg: 10, edge_mm: 20 } },
  { name: 'Weighted pull-ups', movement_key: 'weighted-pullup', type: 'REPS', target: { sets: 3, reps: 3, added_kg: 18 } },
  { name: 'Bouldering', movement_key: 'bouldering', type: 'SESSION', discipline: 'bouldering', sessions_per_week: 2 },
  { name: 'Rope climbing', movement_key: 'rope', type: 'SESSION', discipline: 'rope' },
  { name: 'Running', movement_key: 'running', type: 'TIMED', coach_enabled: false, sessions_per_week: 2, target: { minutes: 30 } },
  { name: 'Stretching', movement_key: 'stretching', type: 'TIMED', sessions_per_week: 3, target: { minutes: 15 } },
];

/** Invites and logs in, up to the screen without a block. */
export async function signUp(page: Page, email: string) {
  sql(`insert into public.allowed_emails (email) values ('${email}')`);
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(await latestCode(email));
  await page.getByRole('button', { name: 'Log in' }).click();
  // Asked for a name once (tested in gym-loop): most tests start without one.
  await page.getByRole('button', { name: 'Later' }).click();
  await expect(page.getByRole('button', { name: 'Create a training program' })).toBeVisible();
}

/** Gives the account a fixed strength block (protocols are partly random) and opens it. */
export async function startFixedBlock(page: Page, email: string, goal: string) {
  const p = JSON.stringify({ theme: 'strength', weeks: 5, exercises: STARTER });
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
       insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', '${goal}', 'bouldering' from auth.users where email = '${email}';
       select public.create_program('${p}'::jsonb)`);
  await page.reload();
  await expect(page.getByText(/Week 1 of/)).toBeVisible();
}

/** Through the screens: ends on the new block screen. */
export async function createProgram(page: Page, climbing: 'Bouldering' | 'Sport climbing' | 'Mix', goal: string) {
  await page.getByRole('button', { name: 'Create a training program' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Winter 2027');
  await page.getByLabel('Final goal').fill(goal);
  await page.getByRole('button', { name: climbing, exact: true }).click();
  await page.getByRole('button', { name: 'Create training program' }).click();
  await expect(page.getByRole('heading', { name: 'New block' })).toBeVisible();
}

/** Weeks are 7 days on a fixed rhythm (decision 2026-12-18-weeks-of-seven-days): a week finished early waits for the
    next one's day 1, and is finished early only when everything is logged. This moves my running block back so its latest
    week started `ago` days ago (7: its 7 days are over, it can be finished as it is), as if the days had passed, and reloads. */
export async function weekPassed(page: Page, ago = 0) {
  const uid = await page.evaluate(() => {
    const k = Object.keys(localStorage).find((x) => x.endsWith('-auth-token'))!;
    return JSON.parse(localStorage.getItem(k)!).user.id as string;
  });
  const today = await page.evaluate(() => new Date().toLocaleDateString('sv')); // YYYY-MM-DD, by the page's clock
  // Back by as many days as its latest week's day 1 is ahead of today.
  sql(`update public.programs p set start_date = p.start_date - k.d, week_one = p.week_one - k.d
    from (select x.id, greatest(0, coalesce(x.week_one, x.start_date) + 7 * (max(w.week_no) - 1) - '${today}'::date + ${ago}) as d
            from public.programs x join public.week_items w on w.program_id = x.id
           where x.user_id = '${uid}' and x.status = 'active' group by x.id) k where k.id = p.id`);
  await page.reload();
}

/** From My week, with a running block. Ending it goes through its deload week. */
export async function endBlock(page: Page, how: 'End block' | 'Delete block' = 'End block') {
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: how, exact: true }).click();
  await page.getByRole('button', { name: `Yes, ${how.toLowerCase()}` }).click();
  if (how === 'End block') { await expect(page.getByRole('heading', { name: 'Deload', exact: true })).toBeVisible(); await weekPassed(page); await finishDeload(page); }
}

/** From My week, a week whose 7 days are over: "Finish week". If something isn't logged, it asks first: yes, as skipped
    (decision 2026-12-21-overdue-week). Ends on the review. */
export async function finishWeek(page: Page) {
  await page.getByRole('button', { name: /^Finish week \d+$/ }).click();
  const yes = page.getByRole('button', { name: 'Yes, finish' });
  await expect(yes.or(page.getByRole('heading', { name: /^(Week \d+|Block) review$/ }))).toBeVisible();
  if (await yes.isVisible()) await yes.click();
  await expect(page.getByRole('heading', { name: /^(Week \d+|Block) review$/ })).toBeVisible();
}

export async function finishDeload(page: Page) {
  await expect(page.getByRole('heading', { name: 'Deload', exact: true })).toBeVisible();
  await weekPassed(page, 7);
  await page.getByRole('button', { name: 'Finish deload week' }).click();
  await page.getByRole('button', { name: 'Yes, finish' }).click();
  await expect(page.getByRole('heading', { name: 'Choose your next block' })).toBeVisible();
}

export async function signUpWithBlock(page: Page, email: string, goal: string) {
  await signUp(page, email);
  await startFixedBlock(page, email, goal);
}

/** Makes two accounts friends, without the screens. */
export const befriend = (a: string, b: string) =>
  sql(`insert into public.friendships (requester_id, addressee_id, accepted) select x.id, y.id, true from auth.users x, auth.users y where x.email = '${a}' and y.email = '${b}'`);

/** New block: starts today instead of the Monday suggested (decision 2026-12-18-start-on-a-monday), so it can be ticked at once. */
export const startToday = (page: Page) => page.getByRole('group', { name: 'Start' }).getByRole('button', { name: /^Today/ }).click();
