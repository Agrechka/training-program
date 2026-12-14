<script lang="ts">
  import { onMount } from 'svelte';
  import { THEME_LABEL, weekName } from 'coach-core';
  import { me } from '../lib/data.svelte.ts';
  import { block, type PastBlock } from '../lib/logbook.ts';
  import Achieved from './Achieved.svelte';
  import LogEntry from './LogEntry.svelte';

  let { id, week }: { id: string; week?: number } = $props();
  let b = $state<PastBlock | null>(null);
  let myId = $state('');
  let n = $state(0);
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      myId = await me();
      b = await block(id);
      if (b) n = week && b.weeks[week - 1] ? week : b.weeks.length;
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });
  const entries = $derived(b?.weeks[n - 1] ?? []);
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
{#if b}
  <h1>{THEME_LABEL[b.theme]}</h1>
  <p class="muted">{b.program.name} · Goal: {b.program.goal}</p>
  <div class="weeks" role="group" aria-label="Week">
    {#each b.weeks as _, i}<button class:on={n === i + 1} aria-pressed={n === i + 1} onclick={() => (n = i + 1)}>{weekName(i + 1, b.trainingWeeks)}</button>{/each}
  </div>
  <p class="muted">{entries.filter((e) => e.log?.done).length}/{entries.length} done</p>
  {#each entries as entry (entry.item_id)}<LogEntry {entry} {myId} />{/each}
  {#if b.achievements.length}
    <h2>Achievements in this block</h2>
    {#each b.achievements as a (a.id)}<Achieved {a} {myId} ondeleted={() => (b!.achievements = b!.achievements.filter((s) => s.id !== a.id))} />{/each}
  {/if}
{:else if error}
  <p class="error">{error}</p>
{:else}
  <p class="muted">{loaded ? 'This block doesn’t exist any more.' : 'Loading…'}</p>
{/if}

<style>
  .weeks { display: flex; flex-wrap: wrap; gap: 6px; margin: 14px 0 8px; }
  .weeks button { padding: 6px 14px; min-height: 38px; font-size: 13px; font-weight: 400; border-radius: 19px; }
  .weeks button.on { background: var(--text); color: #fff; }
</style>
