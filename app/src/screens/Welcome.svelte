<script lang="ts">
  // Told once: the founder starts as a friend, so they see this person's training.
  import { onMount } from 'svelte';
  import { me, supabase } from '../lib/data.svelte.ts';

  let show = $state(false);
  onMount(async () => {
    const { data } = await supabase.rpc('needs_welcome');
    show = data === true;
  });
  async function close() {
    show = false;
    await supabase.from('profiles').update({ welcomed: true }).eq('id', await me());
  }
</script>

{#if show}
  <aside aria-label="Welcome">
    <strong>Welcome to GetStrong</strong>
    <p>Asya, who made this app, is your first friend and can see your training. You can remove her anytime.</p>
    <div class="row"><button class="primary" onclick={close}>OK</button>
      <button class="link" onclick={async () => { await close(); location.hash = '/friends/list'; }}>See my friends</button></div>
  </aside>
{/if}

<style>
  aside { background: var(--field); border-radius: 18px; padding: 14px 16px; margin-bottom: 16px; }
  .row { margin-top: 10px; gap: 16px; }
</style>
