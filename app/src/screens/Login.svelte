<script lang="ts">
  import { supabase } from '../lib/data.svelte.ts';

  let email = $state('');
  let code = $state('');
  let sent = $state(false);
  let busy = $state(false);
  let error = $state('');

  async function sendCode(e: Event) {
    e.preventDefault();
    busy = true;
    error = '';
    const { error: err } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase() });
    busy = false;
    if (err) error = err.message;
    else sent = true;
  }

  async function verify(e: Event) {
    e.preventDefault();
    busy = true;
    error = '';
    const { error: err } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    busy = false;
    if (err) error = err.message.includes('expired') || err.message.includes('invalid') ? 'Wrong or expired code. Try again or send a new one.' : err.message;
  }
</script>

<h1>Training log</h1>
{#if !sent}
  <form onsubmit={sendCode}>
    <label for="email">Email</label>
    <input id="email" type="email" autocomplete="email" bind:value={email} required />
    <p class="muted">We'll email you a 6-digit code. This app is invite-only.</p>
    <button class="primary" disabled={busy || !email}>Send code</button>
  </form>
{:else}
  <form onsubmit={verify}>
    <p class="muted">Code sent to {email}.</p>
    <label for="code">6-digit code</label>
    <input id="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" bind:value={code} required />
    <div class="row" style="margin-top:10px">
      <button class="primary" disabled={busy || code.length < 6}>Log in</button>
      <button type="button" class="link" onclick={() => { sent = false; code = ''; }}>Use another email</button>
    </div>
  </form>
{/if}
{#if error}<p class="error">{error}</p>{/if}
