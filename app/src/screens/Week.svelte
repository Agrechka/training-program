<script lang="ts">
  import { onMount } from 'svelte';
  import { loadWeek, syncState, outbox, type Week } from '../lib/data.svelte.ts';
  import ItemCard from './ItemCard.svelte';
  import Icon from './Icon.svelte';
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
  <button class="primary wide" onclick={() => (location.hash = '/editor')}>Create a block</button>
{:else}
  <section>
    <div class="spread">
      <span>{THEME_LABEL[week.program.theme]}</span>
      <button class="icon" aria-label="Edit week" title="Edit week" onclick={() => (location.hash = '/editor')}><Icon name="pencil" size={20} /></button>
    </div>
    <h1>{week.program.goal}</h1>
    <progress max={week.items.length} value={done} aria-label="Exercises done this week"></progress>
    <div class="spread small"><span>Week {week.weekNo} of {week.program.weeks}</span><span>{done}/{week.items.length} done</span></div>
  </section>

  {#if syncState.pending > 0}
    <p class="muted">⏳ {syncState.pending} log{syncState.pending === 1 ? '' : 's'} waiting to sync{syncState.offline ? ' (no connection)' : ''}
      <button class="link" onclick={() => outbox.flush()}>Retry</button></p>
  {:else if week.fromCache}
    <p class="muted">Offline: last saved copy.</p>
  {/if}

  {#each [...week.items].sort((a, b) => (nameOf(a.exercise_id)?.sort_order ?? 0) - (nameOf(b.exercise_id)?.sort_order ?? 0) || a.session_no - b.session_no) as item (item.id)}
    {@const ex = nameOf(item.exercise_id)!}
    <ItemCard {week} {item} exercise={ex} lastNote={item.session_no === 1 ? week.lastNotes[ex.id] : undefined} />
  {/each}

  <button class="primary wide" style="margin-top:12px" disabled={!canFinish} onclick={() => (location.hash = '/review')}>
    {canFinish ? 'Finish week' : 'Sync logs to finish the week'}
  </button>
{/if}

<style>
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; margin-bottom: 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  section h1 { font-size: 20px; margin: 2px 0 20px; overflow-wrap: anywhere; }
  section .spread { font-size: 14px; color: #c9cbd3; }
  section .icon { color: #fff; margin-right: -10px; }
  .small { margin-top: 8px; }
</style>
