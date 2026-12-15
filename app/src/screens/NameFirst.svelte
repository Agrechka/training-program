<script lang="ts">
  // Right after the first login: the name friends will see, started from the email, so nobody stays "Climber".
  import { untrack } from 'svelte';
  import { nameTaken, updateProfile } from '../lib/social.ts';

  let { email, ondone }: { email: string; ondone: (name: string | null) => void } = $props();
  let name = $state(untrack(() => email.split('@')[0].slice(0, 40))); // a starting value, theirs to change
  let error = $state('');
  let busy = $state(false);

  async function save(e: SubmitEvent) {
    e.preventDefault();
    const next = name.trim();
    if (!next) return void (error = 'Write a name, or choose Later.');
    busy = true;
    error = '';
    try {
      if (await nameTaken(next)) error = 'This name is taken. Try another one.';
      else { await updateProfile({ display_name: next }); ondone(next); }
    } catch {
      error = 'Not saved. Check your connection and try again.';
    }
    busy = false;
  }
</script>

<form class="first" onsubmit={save}>
  <h1>What should friends call you?</h1>
  <p class="muted">It's how friends find you and see your training. You can change it later in Profile.</p>
  <label for="first-name">My name</label>
  <!-- svelte-ignore a11y_autofocus -->
  <input id="first-name" bind:value={name} maxlength="40" autocomplete="name" enterkeyhint="done" autofocus />
  {#if error}<p class="error" role="alert">{error}</p>{/if}
  <button class="primary" disabled={busy}>Continue</button>
  <button type="button" class="link" onclick={() => ondone(null)}>Later</button>
</form>

<style>
  .first { display: flex; flex-direction: column; gap: 10px; padding-top: 24px; }
  .first h1 { margin: 0; }
  .first .primary { margin-top: 6px; }
</style>
