import { expect, test } from 'vitest';
import { CONTACT, loginHelpLink } from '../src/lib/contact.ts';

test('the login help email opens with a subject the owner can filter on', () => {
  for (const [link, subject] of [[loginHelpLink(), '[GetStrong login] I can’t log in']] as const) {
    const url = new URL(link);
    expect(url.pathname).toBe(CONTACT);
    expect(url.searchParams.get('subject')).toBe(subject);
    expect(link).not.toContain('+'); // email apps show a plus, not a space
  }
});
