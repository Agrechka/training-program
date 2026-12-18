<script lang="ts">
  // The RPE to aim for, where it depends on the block: hangs and weighted pull-ups.
  import { aimNote, aimText, type ExType, type Theme, type Track } from 'coach-core';

  let { of, theme }: { of: { movement_key?: string | null; type: ExType; grip?: string | null; discipline?: string | null; tracks?: Track[] | null }; theme: Theme } = $props();
  const aim = $derived(aimText(of, theme)), note = $derived(aimNote(of, theme));
</script>

{#if aim}<p class="aim"><strong>Aim: {aim}</strong>{#if note}<span class="muted">{note}</span>{/if}</p>{/if}

<style>
  .aim { margin: 6px 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 10px; }
  strong { font-weight: 500; }
</style>
