// "Share your thoughts": stores the message (with the person's rights, so the daily limit applies)
// and emails it to the owner through Brevo, with who sent it. Replying to the email answers the person.
// Settings, entered by the owner with `npx supabase secrets set`: BREVO_API_KEY, MESSAGE_FROM (an address
// Brevo may send from), MESSAGE_TO (where it arrives). BREVO_URL only for tests.
import { createClient } from 'npm:@supabase/supabase-js@2';

const SUBJECT = '[GETSTRONG - FEEDBACK]';
const TOPICS: Record<string, string> = { feedback: 'Feedback', question: 'Question', kudos: 'Kudos', other: 'Other' };
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return answer(405, { error: 'POST only' });
  const env = (k: string) => Deno.env.get(k) ?? '';
  const key = env('BREVO_API_KEY'), from = env('MESSAGE_FROM'), to = env('MESSAGE_TO');
  if (!key || !from || !to) return answer(503, { error: 'Messages aren’t set up yet.' });

  const auth = req.headers.get('Authorization') ?? '';
  const asPerson = createClient(env('SUPABASE_URL'), env('SUPABASE_ANON_KEY'), { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await asPerson.auth.getUser(auth.replace(/^Bearer /, ''));
  if (!user) return answer(401, { error: 'Please log in again.' });

  let input: { topic?: string; body?: string; app_version?: string; device?: string };
  try { input = await req.json(); } catch { return answer(400, { error: 'Bad request' }); }
  const { data: row, error } = await asPerson.from('messages')
    .insert({ topic: input.topic ?? null, body: String(input.body ?? '').trim(), app_version: input.app_version ?? null, device: input.device ?? null })
    .select().single();
  if (error) return answer(400, { error: error.message });

  const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'));
  const { data: profile } = await admin.from('profiles').select('display_name').eq('id', user.id).single();
  const name = profile?.display_name?.trim() || 'A climber without a name yet';
  const text = [
    // No angle brackets: Brevo reads <…> as a tag and drops the address.
    `From: ${name}`,
    `Email: ${user.email}`,
    row.topic ? `About: ${TOPICS[row.topic]}` : '',
    `Sent: ${row.created_at.slice(0, 16).replace('T', ' ')} UTC`,
    '',
    row.body,
    '',
    '--',
    `Account: ${user.id}`,
    `Joined: ${user.created_at.slice(0, 10)}`,
    `App version: ${row.app_version ?? 'unknown'}`,
    `Phone or browser: ${row.device ?? 'unknown'}`,
    '',
    'Reply to this email to answer them.',
  ].filter((l, i) => l !== '' || i !== 2).join('\n');

  const sent = await fetch(env('BREVO_URL') || 'https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'GetStrong', email: from },
      to: [{ email: to }],
      replyTo: { email: user.email, name },
      subject: `${SUBJECT} ${name} (${user.email})`,
      textContent: text,
    }),
  }).catch(() => null);
  if (!sent?.ok) {
    // Not delivered: take it back, so trying again doesn't count twice and nothing waits unseen.
    console.error('Brevo', sent?.status, await sent?.text().catch(() => ''));
    await admin.from('messages').delete().eq('id', row.id);
    return answer(502, { error: 'It wasn’t sent. Please try again in a moment.' });
  }
  await admin.from('messages').update({ emailed_at: new Date().toISOString() }).eq('id', row.id);
  return answer(200, { ok: true });
});
