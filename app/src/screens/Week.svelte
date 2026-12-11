<script lang="ts">
  import { onMount } from 'svelte';
  import { loadWeek, syncState, outbox, type Week } from '../lib/data.svelte.ts';
  import ItemCard from './ItemCard.svelte';
  import Nav from './Nav.svelte';
  import { THEME_LABEL } from 'coach-core';

  let week = $state<Week | null>(null);
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      week = await loadWeek();
    } catch (e) {
      const msg = (e as { message?: string })?.message ?? String(e);
      error = /fetch|network|load failed/i.test(msg)
        ? 'Can’t reach the server. If this lasts, the database may be asleep: open the Supabase dashboard and press Restore.'
        : `Something went wrong loading your week: ${msg}`;
    }
    loaded = true;
  });

  const done = $derived(week ? week.items.filter((i) => week!.logs[i.id]?.done).length : 0);
  const canFinish = $derived(syncState.pending === 0 && !syncState.offline);
  const nameOf = (id: string) => week?.exercises.find((e) => e.id === id);
</script>

<Nav current="week" />
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if error}
  <p class="error">{error}</p>
  <button onclick={() => location.reload()}>Try again</button>
{:else if !week}
  <h1>No active block</h1>
  <p class="muted">Create your block with its goal to start logging.</p>
  <button class="primary" onclick={() => (location.hash = '/editor')}>Create a block</button>
{:else}
  <div class="spread">
    <div>
      <span class="tag">{THEME_LABEL[week.program.theme].toUpperCase()}</span>
      <h1>{week.program.name}</h1>
    </div>
    <button class="link" onclick={() => (location.hash = '/editor')}>Edit</button>
  </div>
  <p><strong>Goal:</strong> {week.program.goal}</p>
  <button onclick={() => (location.hash = '/achievement')}>+ Achievement</button>
  <div class="spread muted">
    <span>Week {week.weekNo} of {week.program.weeks}</span>
    <span>{done}/{week.items.length} done</span>
  </div>
  <progress max={week.program.weeks} value={week.weekNo} style="width:100%"></progress>

  {#if syncState.pending > 0}
    <p class="muted">⏳ {syncState.pending} log{syncState.pending === 1 ? '' : 's'} waiting to sync{syncState.offline ? ' (no connection)' : ''}
      <button class="link" onclick={() => outbox.flush()}>Retry</button></p>
  {:else if week.fromCache}
    <p class="muted">Offline: showing the last saved copy of this week.</p>
  {/if}

  {#each [...week.items].sort((a, b) => (nameOf(a.exercise_id)?.sort_order ?? 0) - (nameOf(b.exercise_id)?.sort_order ?? 0) || a.session_no - b.session_no) as item (item.id)}
    {@const ex = nameOf(item.exercise_id)!}
    <ItemCard {week} {item} exercise={ex} lastNote={item.session_no === 1 ? week.lastNotes[ex.id] : undefined} />
  {/each}

  <div class="bottom"><div>
    <button class="primary" disabled={!canFinish} onclick={() => (location.hash = '/review')}>
      {canFinish ? 'Finish week' : 'Sync logs to finish the week'}
    </button>
  </div></div>
{/if}
