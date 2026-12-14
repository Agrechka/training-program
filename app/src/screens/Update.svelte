<script lang="ts">
  // Phones keep an installed app open for days. Coming back to it, look for a newer version.
  import { onMount } from 'svelte';
  import { newerVersion } from '../lib/version.ts';

  let ready = $state(false);
  onMount(() => {
    const look = async () => {
      if (document.visibilityState === 'visible' && !ready) ready = await newerVersion();
    };
    document.addEventListener('visibilitychange', look);
    return () => document.removeEventListener('visibilitychange', look);
  });
</script>

{#if ready}
  <div class="update" role="status"><span>New version ready</span><button onclick={() => location.reload()}>Update</button></div>
{/if}

<style>
  .update { max-width: 528px; margin: 12px auto 0; width: calc(100% - 32px); display: flex; justify-content: space-between; align-items: center; gap: 12px; background: var(--field); border-radius: 14px; padding: 6px 6px 6px 14px; font-size: 14px; }
  button { background: var(--text); color: #fff; min-height: 40px; padding: 6px 14px; }
</style>
