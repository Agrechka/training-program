<script lang="ts">
  import { onMount } from 'svelte';
  import { currentCycle, DAYS, deletedCache, finishBlock, loadWeek, me, syncState, outbox, type Cycle, type Week } from '../lib/data.svelte.ts';
  import ItemCard from './ItemCard.svelte';
  import Icon from './Icon.svelte';
  import BlockGuide from './BlockGuide.svelte';
  import Welcome from './Welcome.svelte';
  import Plan from './Plan.svelte';
  import CycleCard from './CycleCard.svelte';
  import { commentsFor, type Comment } from '../lib/social.ts';
  import Nav from './Nav.svelte';
  import Me from './Me.svelte';
  import { sessionPlace } from '../lib/order.ts';
  import { paceOf } from '../lib/pace.ts';
  import { clock, itemMinutes, minutesOf } from '../lib/time.ts';
  import { DELOAD_TEXT, formatMinutes, isDeload, THEME_LABEL } from 'coach-core';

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
  /** What the week still asks: a skipped exercise leaves it, in time and in count. */
  const expected = $derived(week ? week.items.filter((i) => week!.logs[i.id]?.done !== false) : []);
  const minutes = $derived(week ? { done: minutesOf(week, expected.filter((i) => week!.logs[i.id]?.done)), total: minutesOf(week, expected) } : { done: 0, total: 0 });
  const canFinish = $derived(syncState.pending === 0 && !syncState.offline);
  const nameOf = (id: string) => week?.exercises.find((e) => e.id === id);
  let planning = $state(false);
  const deload = $derived(week ? isDeload(week.weekNo, week.program.weeks) : false);
  const pace = $derived(week?.started ? paceOf({ items: week.items.map((i) => ({ id: i.id, minutes: itemMinutes(week!, i) })), logs: week.logs, started: week.started, deload }) : null);
  /** Today's share is done (or the whole week): the bar turns green. */
  const met = $derived(!!pace && minutes.total > 0 && (pace.state === 'done' || minutes.done >= pace.goal * minutes.total - 0.5));
  let ending = $state(false);
  let failed = $state('');
  async function endDeload() {
    failed = '';
    try {
      await finishBlock(week!.program.id);
      deletedCache();
      location.reload();
    } catch (e) {
      failed = (e as Error).message;
    }
  }
  /** A day's exercises in the block's order: climbing first, cardio last (coach-core/src/order.ts). */
  const rank = (id: string) => week!.exercises.findIndex((e) => e.id === id);
  const on = (day: number | null) => week!.items.filter((i) => (i.day ?? null) === day)
    .sort((a, b) => rank(a.exercise_id) - rank(b.exercise_id) || a.session_no - b.session_no);
  const planned = $derived(week?.items.some((i) => i.day) ?? false);
  const today = (new Date().getDay() + 6) % 7 + 1; // 1 = Monday
</script>

{#if !planning}<Nav current="week" /><Me />{/if}
{#if loaded && !week}<Welcome />{/if}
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
      {#if deload}<span>End of your {THEME_LABEL[week.program.theme].toLowerCase()} block</span>
      {:else}<span>Week {week.weekNo} of {week.program.weeks}</span>
      <button class="icon" aria-label="Edit week" title="Edit week" onclick={() => (location.hash = '/editor')}><Icon name="pencil" size={20} /></button>{/if}
    </div>
    <div class="title"><h1>{deload ? 'Deload week' : THEME_LABEL[week.program.theme]}</h1>{#if !deload}<BlockGuide theme={week.program.theme} />{/if}</div>
    {#if deload}<p class="about">{DELOAD_TEXT}</p>{/if}
    <button class="goal" onclick={() => (location.hash = '/program')} aria-label={`Training program ${week.program.cycle.name}`}><span>{week.program.cycle.name}</span>Goal: {week.program.cycle.goal}</button>
    {#if pace}<p class="pace"><span class="dot" class:late={pace.state === 'behind'} class:over={pace.state === 'over'}></span>{pace.text}</p>{/if}
    <div class="bar">
      <progress class:met={met} max={minutes.total || 1} value={minutes.done} aria-label="Time done this week"></progress>
      {#if pace}<span class="now" style:left={`${pace.goal * 100}%`}></span>{/if}
    </div>
    {#if pace}<p class="day" style:left={`clamp(0px, calc(${pace.goal * 100}% - 56px), calc(100% - 112px))`}>Today: day {pace.day}{pace.day <= 7 ? ' of 7' : ''}</p>{/if}
    {#if week.items.length}<p class="small">Weekly completion: {clock(minutes.done)} / {clock(minutes.total)} · {expected.length - done} / {expected.length} exercises left</p>{/if}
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
  {/if}
  {#each on(d) as item (item.id)}
    {@const ex = nameOf(item.exercise_id)!}
    <ItemCard {week} {item} exercise={ex} lastNote={sessionPlace(item, week.items) === 1 ? week.lastNotes[ex.id] : undefined} {myId} bind:comments={comments[item.id]} />
  {/each}
  </div>
  {/each}

  {#if ending}
    <div class="card">
      <p>Finish your deload week and choose your next block?</p>
      <div class="row"><button class="primary" disabled={!canFinish} onclick={endDeload}>Yes, finish</button><button class="link" onclick={() => (ending = false)}>Not yet</button></div>
      {#if failed}<p class="error" role="alert">{failed}</p>{/if}
    </div>
  {:else}
  <button class="primary wide" style="margin-top:12px" disabled={!canFinish} onclick={() => { if (deload) ending = true; else location.hash = '/review'; }}>
    {!canFinish ? 'Sync logs to finish the week' : deload ? 'Finish deload week' : 'Finish week'}
  </button>
  {/if}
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
  section h1 { font-size: 20px; margin: 2px 0 4px; }
  section .spread { font-size: 14px; color: #c9cbd3; }
  section .icon { color: #fff; margin-right: -10px; }
  section .about { font-size: 14px; margin: 4px 0 10px; }
  .small { margin: 8px 0 0; font-size: 14px; color: #c9cbd3; }
  .pace { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-size: 14px; }
  .dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: var(--green); }
  .dot.late { background: #ff9a9a; }
  .dot.over { background: #c9cbd3; }
  .bar { position: relative; display: flex; }
  .met::-webkit-progress-value { background: var(--green); }
  .met::-moz-progress-bar { background: var(--green); }
  /* Today: the bar should reach this line by tonight. The dark edge cuts it out of the bar. */
  .now { position: absolute; top: -5px; bottom: -5px; width: 3px; margin-left: -1.5px; border-radius: 2px; background: #fff; box-shadow: 0 0 0 2px var(--text); }
  .day { position: relative; width: 112px; text-align: center; white-space: nowrap; margin: 8px 0 12px; font-size: 12.5px; line-height: 1.2; color: #c9cbd3; }
  @media (max-width: 380px) { .small { font-size: 12.5px; } }
</style>
