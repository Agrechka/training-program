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

/** Invites, logs in, and creates a block with the starter exercises. */
export async function signUpWithBlock(page: Page, email: string, goal: string) {
  sql(`insert into public.allowed_emails (email) values ('${email}')`);
  await page.goto('/');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(await latestCode(email));
  await page.getByRole('button', { name: 'Log in' }).click();
  await page.getByRole('button', { name: 'Create a block' }).click();
  await page.getByLabel('Goal of the block (required)').fill(goal);
  await page.getByRole('button', { name: 'Start block' }).click();
  await expect(page.getByText(/Week 1 of/)).toBeVisible();
}
