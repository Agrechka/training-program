<script lang="ts">
  import { onMount } from 'svelte';
  import { currentCycle, DAYS, loadWeek, me, syncState, outbox, type Cycle, type Week } from '../lib/data.svelte.ts';
  import ItemCard from './ItemCard.svelte';
  import Icon from './Icon.svelte';
  import BlockGuide from './BlockGuide.svelte';
  import Welcome from './Welcome.svelte';
  import Plan from './Plan.svelte';
  import CycleCard from './CycleCard.svelte';
  import { commentsFor, type Comment } from '../lib/social.ts';
  import Nav from './Nav.svelte';
  import { minutesOf, weekTotal } from '../lib/time.ts';
  import { formatMinutes, THEME_LABEL } from 'coach-core';

  let week = $state<Week | null>(null);
  let cycle = $state<Cycle | null>(null);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      week = await loadWeek();
      if (!week) cycle = await currentCycle();
      else if (!week.fromCache) {
        // Comments are extra: the week works without them.
        void Promise.all([commentsFor(week.items.map((i) => i.id), []), me()]).then(([c, id]) => { comments = c; myId = id; }, () => {});
      }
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
  let planning = $state(false);
  /** A day's exercises in the block's order: fingers and power first, when fresh. */
  const on = (day: number | null) => week!.items.filter((i) => (i.day ?? null) === day)
    .sort((a, b) => (nameOf(a.exercise_id)?.sort_order ?? 0) - (nameOf(b.exercise_id)?.sort_order ?? 0) || a.session_no - b.session_no);
  const planned = $derived(week?.items.some((i) => i.day) ?? false);
  const today = (new Date().getDay() + 6) % 7 + 1; // 1 = Monday
</script>

{#if !planning}<Nav current="week" />{/if}
<Welcome />
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if error}
  <p class="error">{error}</p>
  <button onclick={() => location.reload()}>Try again</button>
{:else if cycle}
  <CycleCard {cycle} />
{:else if !week}
  <h1>No training program yet</h1>
  <p class="muted">Set your goal first. Then build it up, block by block.</p>
  <button class="primary wide" onclick={() => (location.hash = '/program')}>Create a training program</button>
{:else}
  <section>
    <div class="spread">
      <span>Week {week.weekNo} of {week.program.weeks}</span>
      <button class="icon" aria-label="Edit week" title="Edit week" onclick={() => (location.hash = '/editor')}><Icon name="pencil" size={20} /></button>
    </div>
    <div class="title"><h1>{THEME_LABEL[week.program.theme]}</h1><BlockGuide theme={week.program.theme} /></div>
    <button class="goal" onclick={() => (location.hash = '/program')} aria-label={`Training program ${week.program.cycle.name}`}><span>{week.program.cycle.name}</span>Goal: {week.program.cycle.goal}</button>
    <progress max={week.items.length} value={done} aria-label="Exercises done this week"></progress>
    <div class="spread small"><span>{done}/{week.items.length} done</span></div>
  </section>

  {#if !planning}
  <div class="tools">
    <button class="plan" onclick={() => (planning = true)}>{planned ? 'Change the plan' : 'Plan your week'}</button>
    <button class="round" aria-label="Add achievement" title="Add achievement" onclick={() => (location.hash = '/achievement')}><Icon name="trophy" size={20} /></button>
  </div>
  {/if}

  {#if syncState.pending > 0}
    <p class="muted">⏳ {syncState.pending} log{syncState.pending === 1 ? '' : 's'} waiting to sync{syncState.offline ? ' (no connection)' : ''}
      <button class="link" onclick={() => outbox.flush()}>Retry</button></p>
  {:else if week.fromCache}
    <p class="muted">Offline: last saved copy.</p>
  {/if}

  {#if planning}
    <Plan bind:week {on} ondone={() => { planning = false; scrollTo(0, 0); }} />
  {:else}
  {#each [1, 2, 3, 4, 5, 6, 7, null].filter((d) => on(d).length) as d (d)}
  <div role="group" aria-label={d ? DAYS[d - 1] : 'Any day'}>
  {#if planned}<h2>{d ? DAYS[d - 1] : 'Any day'}{#if d === today}<span class="tag">Today</span>{/if}<span class="time">{formatMinutes(minutesOf(week, on(d)))}</span></h2>
  {:else}<p class="muted total">{weekTotal(week)}</p>{/if}
  {#each on(d) as item (item.id)}
    {@const ex = nameOf(item.exercise_id)!}
    <ItemCard {week} {item} exercise={ex} lastNote={item.session_no === 1 ? week.lastNotes[ex.id] : undefined} {myId} bind:comments={comments[item.id]} />
  {/each}
  </div>
  {/each}

  <button class="primary wide" style="margin-top:12px" disabled={!canFinish} onclick={() => (location.hash = '/review')}>
    {canFinish ? 'Finish week' : 'Sync logs to finish the week'}
  </button>
  {/if}
{/if}

<style>
  .tools { display: flex; gap: 10px; }
  .plan { flex: 1; }
  .round { width: 44px; height: 44px; padding: 0; flex: none; border-radius: 50%; display: grid; place-items: center; }
  .goal { all: unset; box-sizing: border-box; display: block; width: 100%; cursor: pointer; font-size: 13px; color: #c9cbd3; margin: 0 0 18px; overflow-wrap: anywhere; }
  .goal:focus-visible { outline: 2px solid #fff; outline-offset: 4px; border-radius: 4px; }
  .goal span { display: block; color: #fff; }
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; margin-bottom: 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  .title { display: flex; align-items: center; }
  h2 { display: flex; align-items: center; gap: 8px; }
  h2 .tag { font-weight: 500; }
  h2 .time { font-size: 14px; font-weight: 400; color: var(--muted); }
  .total { margin: 14px 0 8px; }
  section h1 { font-size: 20px; margin: 2px 0 4px; }
  section .spread { font-size: 14px; color: #c9cbd3; }
  section .icon { color: #fff; margin-right: -10px; }
  .small { margin-top: 8px; }
</style>
