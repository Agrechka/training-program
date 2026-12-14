import { expect, test } from 'vitest';
import { CONTACT, loginHelpLink, messageLink, problemLink } from '../src/lib/contact.ts';

test('emails open with a subject the owner can filter on', () => {
  for (const [link, subject] of [[messageLink(), '[GetStrong] Message'], [loginHelpLink(), '[GetStrong login] I can’t log in'], [problemLink('Phone & co', 'abc'), '[GetStrong problem] ']] as const) {
    const url = new URL(link);
    expect(url.pathname).toBe(CONTACT);
    expect(url.searchParams.get('subject')).toBe(subject);
    expect(link).not.toContain('+'); // email apps show a plus, not a space
  }
  const body = new URL(problemLink('Phone & co', 'abc')).searchParams.get('body')!;
  expect(body).toContain('App version: abc\r\nPhone or browser: Phone & co');
});
