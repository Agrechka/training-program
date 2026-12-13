<script lang="ts">
  import { exportProgram } from '../lib/excel.ts';
  import type { PastProgram } from '../lib/logbook.ts';
  import Icon from './Icon.svelte';

  let { load }: { load: () => Promise<PastProgram | undefined> | PastProgram } = $props();
  let busy = $state(false);
  let error = $state('');

  async function run() {
    busy = true;
    error = '';
    try {
      const p = await load();
      if (p) await exportProgram(p);
    } catch {
      error = 'Couldn’t make the file. Check your connection and try again.';
    }
    busy = false;
  }
</script>

<button class="wide" disabled={busy} onclick={run}><Icon name="download" size={18} /> {busy ? 'Making the file…' : 'Export to Excel'}</button>
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  button { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 44px; margin-top: 10px; }
</style>
