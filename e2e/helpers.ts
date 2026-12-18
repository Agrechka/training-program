import { execFileSync } from 'node:child_process';
import { expect, type Page } from '@playwright/test';

export const DB = 'postgresql://postgres:postgres@127.0.0.1:54322/postgres';
export const MAIL = 'http://127.0.0.1:54324';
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

/** From My week, with a running block. Ending it goes through its deload week. */
export async function endBlock(page: Page, how: 'End block' | 'Delete block' = 'End block') {
  await page.getByRole('button', { name: 'Edit week' }).click();
  await page.getByRole('button', { name: how, exact: true }).click();
  await page.getByRole('button', { name: `Yes, ${how.toLowerCase()}` }).click();
  if (how === 'End block') await finishDeload(page);
}

export async function finishDeload(page: Page) {
  await expect(page.getByRole('heading', { name: 'Deload', exact: true })).toBeVisible();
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
