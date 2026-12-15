import { expect, test } from '@playwright/test';
import { signUp, sql } from './helpers.ts';
import { fakeBrevo } from './fake-brevo.mts';

// The server function sends to the fake Brevo given in supabase/functions/test.env.
test('a message to Asya is emailed to her from the app, with who sent it', async ({ page }) => {
  const { mails, server } = await fakeBrevo();
  try {
    const t = Date.now();
    const email = `msg+${t}@example.com`;
    await signUp(page, email);
    const id = sql(`select id from auth.users where email = '${email}'`);
    sql(`update public.profiles set display_name = 'Mia ${t}' where id = '${id}'`);
    await page.goto('/#/profile');
    await page.getByRole('link', { name: 'Share your thoughts' }).click();
    await expect(page.getByRole('heading', { name: 'Share your thoughts' })).toBeVisible();
    const send = page.getByRole('button', { name: 'Send' });
    await expect(send).toBeDisabled();
    await page.getByRole('button', { name: 'Feedback' }).click();
    await page.getByLabel('Your message').fill(`Could the timer beep? ${t}`);
    await page.screenshot({ path: 'test-results/m-form.png' });
    await send.click();
    await expect(page.getByText('Thanks, it’s sent.')).toBeVisible();
    await page.screenshot({ path: 'test-results/m-sent.png' });

    const mine = mails.filter((m) => m.body.textContent.includes(`${t}`));
    expect(mine).toHaveLength(1);
    const m = mine[0].body;
    expect(m.subject).toBe(`[GETSTRONG - FEEDBACK] Mia ${t} (${email})`);
    expect(m.to).toEqual([{ email: 'owner@example.com' }]);
    expect(m.replyTo).toEqual({ email, name: `Mia ${t}` });
    expect(m.textContent).toContain(`From: Mia ${t}\nEmail: ${email}\nAbout: Feedback`);
    expect(m.textContent).not.toContain('<');
    expect(m.textContent).toContain(`Could the timer beep? ${t}`);
    expect(m.textContent).toContain(`Account: ${id}`);
    expect(mine[0].headers['api-key']).toBe('local-test');
    expect(sql(`select count(*) filter (where emailed_at is not null) || '/' || count(*) from public.messages where user_id = '${id}'`)).toBe('1/1');

    // When Brevo fails, the person is told, keeps the text, and nothing is left half-sent.
    server.close();
    await page.getByRole('button', { name: 'Send another message' }).click();
    await page.getByLabel('Your message').fill('Second try');
    await page.getByRole('button', { name: 'Send' }).click();
    await expect(page.getByText('It wasn’t sent. Please try again in a moment.')).toBeVisible();
    await expect(page.getByLabel('Your message')).toHaveValue('Second try');
    expect(sql(`select count(*) from public.messages where user_id = '${id}'`)).toBe('1');
  } finally {
    server.close();
  }
});
