import { expect, test } from '@playwright/test';
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
import { fakeBrevo } from './fake-brevo.mts';
import { sql } from './helpers.ts';

// Not execFileSync: the fake Brevo runs in this process and has to answer meanwhile.
const invite = async (email: string) =>
  (await promisify(execFile)('node', ['.claude/skills/invitefriend/invite.mjs', email, '--local'], { encoding: 'utf8' })).stdout;
const status = () => JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));

// /invitefriend adds the address to the list and emails the invitation through the server function send-invite.
test('the invite command emails the invitation, and only it can', async () => {
  const { mails, server } = await fakeBrevo();
  try {
    const email = `inv+${Date.now()}@example.com`;
    const out = await invite(email);
    expect(out).toContain('INVITED');
    expect(out).toContain('EMAIL SENT from');
    expect(sql(`select count(*) from public.allowed_emails where email = '${email}'`)).toBe('1');
    const mine = mails.filter((m) => m.body.to[0].email === email);
    expect(mine).toHaveLength(1);
    const m = mine[0].body;
    expect(m.subject).toBe('Try my climbing training app');
    expect(m.textContent).toContain(`enter this email address: ${email}`);
    expect(m.replyTo.email).toBe(m.sender.email);

    // Nobody else can use it: not with the public key, not to an address off the list.
    const s = status();
    const call = (key: string, to: string) => fetch(`${s.API_URL}/functions/v1/send-invite`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject: 'x', text: 'x' }),
    });
    expect((await call(s.ANON_KEY, email)).status).toBe(403);
    expect((await call('not-a-key', email)).status).toBe(401);
    const off = await call(s.SERVICE_ROLE_KEY, `nobody+${Date.now()}@example.com`);
    expect(off.status).toBe(400);
    expect(mails.filter((m) => m.body.subject === 'x')).toHaveLength(0);
  } finally {
    server.close();
  }
});
