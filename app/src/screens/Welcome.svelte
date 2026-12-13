<script lang="ts">
  // Shown once to new people.
  import { onMount } from 'svelte';
  import { me, supabase } from '../lib/data.svelte.ts';
  import { suggestedFriend } from '../lib/friends.svelte.ts';

  let show = $state(false);
  onMount(async () => {
    try {
      const { data } = await supabase.from('profiles').select('welcomed').eq('id', await me()).single();
      show = data?.welcomed === false && !!(await suggestedFriend());
    } catch { /* offline: next time */ }
  });
  async function close() {
    show = false;
    await supabase.from('profiles').update({ welcomed: true }).eq('id', await me());
  }
</script>

{#if show}
  <aside aria-label="Welcome">
    <strong>Welcome to GetStrong</strong>
    <p>Your training is private: only friends can see it. Asya, who made this app, would love to be your first friend.</p>
    <div class="row"><button class="primary" onclick={async () => { await close(); location.hash = '/friends/list'; }}>Find friends</button>
      <button class="link" onclick={close}>Not now</button></div>
  </aside>
{/if}

<style>
  aside { background: var(--field); border-radius: 18px; padding: 14px 16px; margin-bottom: 16px; }
  .row { margin-top: 10px; gap: 16px; }
</style>
