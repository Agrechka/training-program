// The email for people who can't log in. Everyone else writes from the app (reports.ts).

/** Public address, forwarded to the owner's inbox by the domain's email forwarding. */
export const CONTACT = 'asya@getstrong.now';
/** The donation page. Empty: the button doesn't show. */
export const DONATE_URL: string = 'https://ko-fi.com/asya';

// The subjects are fixed so the owner can filter on them.
const mail = (subject: string) => `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}`;

export const loginHelpLink = () => mail('[GetStrong login] I can’t log in');
