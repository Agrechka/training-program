// Adds an email to GetStrong's invitation list and prepares the message. Sends nothing.
// node invite.mjs <email> [--check] [--local]
//   --check  only looks the email up    --local  uses the local test database, opens nothing
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flags = args.filter((a) => a.startsWith('--'));
const emails = args.filter((a) => !a.startsWith('--'));
const check = flags.includes('--check'), local = flags.includes('--local');
const stop = (why) => { console.error(`NOT INVITED: ${why}`); process.exit(1); };

if (flags.some((f) => !['--check', '--local'].includes(f))) stop('unknown option');
if (emails.length !== 1) stop('give exactly one email');
const email = emails[0].trim().toLowerCase();
if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(email)) stop('that isn’t a valid email');

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const quoted = `'${email.replaceAll("'", "''")}'`;
function query(sql) {
  let out;
  try {
    out = execFileSync('npx', ['supabase', 'db', 'query', ...(local ? [] : ['--remote', '--yes']), sql, '-o', 'json'],
      { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60_000 });
  } catch (e) {
    stop(`the database didn’t answer as expected.\n${e.stderr || e.message}`);
  }
  const found = /"answer"\s*:\s*"([^"]*)"/.exec(out);
  if (!found) stop('couldn’t read the database’s answer');
  return found[1];
}

const look = `select (exists (select 1 from public.allowed_emails where email = ${quoted}))::text || '|' ||
  (exists (select 1 from auth.users where lower(email) = ${quoted}))::text || '|' ||
  coalesce((select regexp_replace(p.display_name, '["|\\\\]', '', 'g') from public.founder f join public.profiles p on p.id = f.user_id limit 1), '(none)') as answer`;
const [listed, joined, name] = query(look).split('|');

if (check) {
  console.log(joined === 'true' ? 'ALREADY JOINED' : listed === 'true' ? 'ALREADY INVITED' : 'NOT ON THE LIST');
} else {
  if (listed !== 'true') {
    query(`with added as (insert into public.allowed_emails (email) values (${quoted}) on conflict do nothing returning 1) select count(*)::text as answer from added`);
    if (query(look).split('|')[0] !== 'true') stop('the email didn’t reach the list');
  }
  console.log(joined === 'true' ? 'ALREADY JOINED' : listed === 'true' ? 'ALREADY INVITED' : 'INVITED');

  const message = `Hey! I made a climbing training app and I'd love you to try it 💪

1. Open this on your phone: https://agrechka.github.io/training-program/
2. Add it to your home screen. On iPhone, use Safari: Share → Add to Home Screen. On Android, use Chrome: menu → Add to Home screen.
3. Open it from your home screen and enter this email address: ${email}
   You'll get a 6-digit code. Check your spam if you don't see it.
4. In Profile, add your name so friends can find you.

Your training is private: only friends you choose can see it. You'll find a friend request from me: I'd love it if you accept!`;
  if (!local) {
    try {
      execFileSync('pbcopy', { input: message, env: { ...process.env, LANG: 'en_US.UTF-8' } });
      console.log('MESSAGE COPIED');
    } catch { console.log('MESSAGE NOT COPIED'); }
    try {
      execFileSync('open', [`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Try my climbing training app')}&body=${encodeURIComponent(message)}`]);
      console.log('EMAIL DRAFT OPENED (not sent)');
    } catch { console.log('EMAIL DRAFT NOT OPENED'); }
  }
  console.log(`\n${message}\n`);
}
console.log(`YOUR NAME: ${name}`);
