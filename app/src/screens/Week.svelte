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
  import { itemMinutes, minutesOf } from '../lib/time.ts';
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
  /** "1 h 30", "20 min", "0 min". */
  const hm = (m: number) => (m < 0.5 ? '0 min' : formatMinutes(m));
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
      <span><button class="program" onclick={() => (location.hash = '/program')} aria-label={`Training program ${week.program.cycle.name}`}>{week.program.cycle.name}</button> · {#if deload}End of your {THEME_LABEL[week.program.theme].toLowerCase()} block{:else}Week {week.weekNo} of {week.program.weeks}{/if}</span>
      {#if !deload}<button class="icon" aria-label="Edit week" title="Edit week" onclick={() => (location.hash = '/editor')}><Icon name="pencil" size={20} /></button>{/if}
    </div>
    <div class="title"><h1>{deload ? 'Deload week' : THEME_LABEL[week.program.theme]}</h1>{#if !deload}<BlockGuide theme={week.program.theme} />{/if}</div>
    {#if deload}<p class="about">{DELOAD_TEXT}</p>{/if}
    {#if week.items.length}
      <p class="label">Trained this week</p>
      <div class="trained">
        <span class="big">{hm(minutes.done)} <span>of {hm(minutes.total)}</span></span>
        {#if pace}<span class="status" class:late={pace.state === 'behind'} class:over={pace.state === 'over'} title={pace.text}>{pace.short}</span>{/if}
      </div>
      <div class="days" role="img" aria-label={`${hm(minutes.done)} of ${hm(minutes.total)} trained${pace ? `, day ${pace.day}${pace.day <= 7 ? ' of 7' : ''}. ${pace.text}` : ''}`}>
        {#each Array.from({ length: 7 }, (_, d) => d) as d (d)}
          <span class="seg"><i class:late={pace?.state === 'behind' || pace?.state === 'over'} style:width={`${Math.max(0, Math.min(1, minutes.total ? (minutes.done * 7) / minutes.total - d : 0)) * 100}%`}></i></span>
        {/each}
        {#each Array.from({ length: 7 }, (_, d) => d) as d (d)}
          <span class="letter" class:today={pace?.day === d + 1}>{'MTWTFSS'[((pace?.firstWeekday ?? 0) + d) % 7]}</span>
        {/each}
      </div>
      <p class="small">{expected.length - done ? `${expected.length - done} exercise${expected.length - done === 1 ? '' : 's'} left` : 'Every exercise done'}</p>
    {/if}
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
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; margin-bottom: 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  .title { display: flex; align-items: center; }
  h2 { display: flex; align-items: center; gap: 8px; }
  h2 .tag { font-weight: 500; }
  h2 .time { font-size: 14px; font-weight: 400; color: var(--muted); }
  section h1 { font-size: 20px; margin: 2px 0 4px; }
  section .spread { font-size: 14px; color: #c9cbd3; }
  section .icon { color: #fff; margin-right: -10px; }
  section .about { font-size: 14px; margin: 4px 0 10px; }
  .program { all: unset; cursor: pointer; }
  .program:focus-visible { outline: 2px solid #fff; outline-offset: 2px; border-radius: 4px; }
  .label { margin: 14px 0 0; font-size: 12.5px; color: #c9cbd3; }
  .trained { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 10px; }
  .big { font-size: 26px; font-weight: 600; line-height: 1.15; white-space: nowrap; }
  .big span { font-size: 14px; font-weight: 400; color: #c9cbd3; }
  .status { font-size: 13px; color: var(--green); white-space: nowrap; }
  .status.late { color: #ffb0b0; }
  .status.over { color: #c9cbd3; }
  /* The 7 days: each bar is a seventh of the week's time; the letters under them are the days. */
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px 4px; }
  .seg { position: relative; height: 6px; border-radius: 3px; overflow: hidden; background: rgb(255 255 255 / 0.18); }
  .seg i { position: absolute; inset: 0 auto 0 0; background: var(--green); }
  .seg i.late { background: var(--yellow); }
  .letter { text-align: center; font-size: 11.5px; line-height: 1; color: #8a8d96; }
  .letter.today { color: #fff; font-weight: 600; }
  .small { margin: 10px 0 0; font-size: 13px; color: #c9cbd3; }
</style>
