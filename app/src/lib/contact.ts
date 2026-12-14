// How people reach the owner. Everything goes by email: nothing is stored in the app.

/** Public address, forwarded to the owner's inbox by the domain's email forwarding. */
export const CONTACT = 'asya@getstrong.now';
/** The donation page. Empty: the button doesn't show. */
export const DONATE_URL: string = 'https://ko-fi.com/asya';

// The subjects are fixed so the owner can filter on them.
const mail = (subject: string, body = '') =>
  `mailto:${CONTACT}?subject=${encodeURIComponent(subject)}${body && `&body=${encodeURIComponent(body.replace(/\n/g, '\r\n'))}`}`;

export const messageLink = () => mail('[GetStrong] Message');
export const loginHelpLink = () => mail('[GetStrong login] I can’t log in');

/** Ready to fill in. The person sees the details about their phone and can remove them. */
export const problemLink = (device: string, version: string) => mail('[GetStrong problem] ', `What happened?


What were you doing, and on which screen?


(A screenshot helps.)

--
App version: ${version}
Phone or browser: ${device}`);
