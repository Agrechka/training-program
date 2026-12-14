<script lang="ts">
  // Shown to new people until they answer the first friend request, here or in Friends.
  import { onMount } from 'svelte';
  import { me, supabase } from '../lib/data.svelte.ts';
  import { founderRequest, type Person } from '../lib/friends.svelte.ts';
  import FriendButtons from './FriendButtons.svelte';

  let from = $state<Person | null>(null);
  onMount(async () => {
    try {
      const { data } = await supabase.from('profiles').select('welcomed').eq('id', await me()).single();
      if (data?.welcomed === false) from = await founderRequest();
    } catch { /* offline: next time */ }
  });
  async function close() {
    from = null;
    await supabase.from('profiles').update({ welcomed: true }).eq('id', await me());
  }
</script>

{#if from}
  <aside aria-label="Welcome">
    <strong>Welcome to GetStrong</strong>
    <p>Your training is private: only friends can see it. {from.name}, who made this app, would like to be your friend. If you accept, you’ll see each other’s training.</p>
    <FriendButtons person={from} onchange={close} />
  </aside>
{/if}

<style>
  aside { background: var(--field); border-radius: 18px; padding: 14px 16px; margin-bottom: 16px; }
  aside p { margin-bottom: 10px; }
</style>
