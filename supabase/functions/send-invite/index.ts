// Sends an invitation email for the /invitefriend command, from MESSAGE_FROM through Brevo, signed with the
// founder's name. Only the project's server key may call it (the command fetches it on the owner's Mac),
// and only to an address already on the invitation list. Replies go back to MESSAGE_FROM.
import { createClient } from 'npm:@supabase/supabase-js@2';

const answer = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return answer(405, { error: 'POST only' });
  const env = (k: string) => Deno.env.get(k) ?? '';
  // Only a server key (old or new kind) may list accounts: Supabase itself decides, whichever key the command has.
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
  const admin = createClient(env('SUPABASE_URL'), token || 'none', { auth: { persistSession: false } });
  const { error: notServer } = await admin.auth.admin.listUsers({ page: 1, perPage: 1 });
  if (!token || notServer) return answer(403, { error: 'Only the invite command can send invitations.' });
  const key = env('BREVO_API_KEY'), from = env('MESSAGE_FROM');
  if (!key || !from) return answer(503, { error: 'Emails aren’t set up yet.' });

  let input: { to?: string; subject?: string; text?: string };
  try { input = await req.json(); } catch { return answer(400, { error: 'Bad request' }); }
  const to = String(input.to ?? '').trim().toLowerCase(), subject = String(input.subject ?? '').trim(), text = String(input.text ?? '');
  if (!to || !subject || !text || subject.length > 200 || text.length > 5000) return answer(400, { error: 'Bad request' });

  const { data: listed } = await admin.from('allowed_emails').select('email').eq('email', to).maybeSingle();
  if (!listed) return answer(400, { error: 'That address isn’t on the invitation list.' });
  const { data: founder } = await admin.from('founder').select('profiles(display_name)').limit(1).maybeSingle();
  const name = (founder?.profiles as { display_name?: string } | null)?.display_name?.trim() || 'GetStrong';

  const sent = await fetch(env('BREVO_URL') || 'https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { name, email: from }, to: [{ email: to }], replyTo: { email: from, name }, subject, textContent: text }),
  }).catch(() => null);
  if (!sent?.ok) {
    console.error('Brevo', sent?.status, await sent?.text().catch(() => ''));
    return answer(502, { error: 'Brevo didn’t take the email.' });
  }
  return answer(200, { ok: true, from });
});
