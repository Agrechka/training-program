<script lang="ts">
  // Shown once to new people. The first friend request waits in Friends, like any other.
  import { onMount } from 'svelte';
  import { me, supabase } from '../lib/data.svelte.ts';

  let show = $state(false);
  onMount(async () => {
    try {
      const { data } = await supabase.from('profiles').select('welcomed').eq('id', await me()).single();
      show = data?.welcomed === false;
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
    <p>Your training is private: only friends you accept can see it.</p>
    <button class="primary" onclick={close}>OK</button>
  </aside>
{/if}

<style>
  aside { background: var(--field); border-radius: 18px; padding: 14px 16px; margin-bottom: 16px; }
  aside p { margin-bottom: 10px; }
</style>
