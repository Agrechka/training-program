<script lang="ts">
  import { tap } from '../lib/taps.ts';
  import { onMount, tick } from 'svelte';
  import { fly } from 'svelte/transition';
  import { currentCycle, DAYS, deletedCache, finishBlock, loadWeek, me, restartBlock, saveLog, savePlan, syncState, outbox, type Cycle, type Item, type Week } from '../lib/data.svelte.ts';
  import ItemCard from './ItemCard.svelte';
  import Icon from './Icon.svelte';
  import BlockGuide from './BlockGuide.svelte';
  import Welcome from './Welcome.svelte';
  import CycleCard from './CycleCard.svelte';
  import { commentsFor, type Comment } from '../lib/social.ts';
  import Nav from './Nav.svelte';
  import Me from './Me.svelte';
  import { sessionPlace } from '../lib/order.ts';
  import { dateOfDay, paceOf, stateOf } from '../lib/pace.ts';
  import { dayOf, dayRange, dayWords, loggedAt, longDay, sameWeekdayNear, shortDay, weekdayOf } from '../lib/dates.ts';
  import { itemMinutes, minutesOf } from '../lib/time.ts';
  import { autoplan, blockLabel, formatMinutes, isDeload, roleOf, THEME_LABEL } from 'coach-core';

  let week = $state<Week | null>(null);
  let cycle = $state<Cycle | null>(null);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let wholeGoal = $state(false);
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
  const deload = $derived(week ? isDeload(week.weekNo, week.program.weeks) : false);
  const pace = $derived(week?.started ? paceOf({ items: week.items.map((i) => ({ id: i.id, minutes: itemMinutes(week!, i) })), logs: week.logs, started: week.started, weekNo: week.weekNo, deload }) : null);
  // Weeks of 7 days (decision 2026-12-18-weeks-of-seven-days): before its day 1 (it can be planned, not ticked), running, late, or inactive (past day 14).
  const when = $derived(!week?.started ? 'running' : stateOf(week.started));
  /** When a restart would begin: the block's weekday nearest today (decision 2026-12-18-start-on-a-monday). */
  const restartWords = $derived.by(() => {
    if (!week) return '';
    const today = dayOf(new Date()), day = sameWeekdayNear((week.program.week_one ?? week.program.start_date) as string, today);
    return day === today ? 'today' : day < today ? `from ${weekdayOf(day)}` : `on ${dayWords(day).replace(/ \d.*$/, '')}`;
  });
  /** "Week 4", or "Deload week". */
  const nameOfWeek = (n: number) => (isDeload(n, week!.program.weeks) ? 'Deload week' : `Week ${n}`);
  const weekday = (day: string) => { const w = dayWords(day); return w === 'today' || w === 'tomorrow' ? w : new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'long' }); };
  // Before its 7 days are over, a week is finished only once everything is logged, done or skipped (owner, 2026-12-18).
  const open = $derived(week ? week.items.some((i) => !week!.logs[i.id]) : false);
  const notYet = $derived(when === 'running' && open);
  /** Day 8's weekday: "Monday". */
  const dayEight = $derived(week?.started ? new Date(new Date(`${week.started}T12:00`).getTime() + 7 * 86_400_000).toLocaleDateString('en-GB', { weekday: 'long' }) : '');
  let restarting = $state(false);
  async function restart() {
    restarting = true;
    failed = '';
    try {
      await restartBlock(week!);
      deletedCache();
      location.reload();
    } catch (e) {
      failed = (e as Error).message;
      restarting = false;
    }
  }
  // Past its 7 days and not finished (owner, 2026-12-21): "Week 1 is over." in the card, "Finish week 1" under it;
  // what isn't logged is counted as skipped once I say so, then the review opens as usual.
  /** Not logged at all: neither done nor skipped. */
  const unlogged = $derived(week ? week.items.filter((i) => !week!.logs[i.id]) : []);
  let asking = $state(false);
  /** How many weren't logged when "Yes, finish" was tapped: the count doesn't drop to 0 while they're being saved. */
  let toSkip = $state(0);
  let skipping = $state(false);
  const askCount = $derived(skipping ? toSkip : unlogged.length);
  function finishLate() {
    failed = '';
    if (deload) ending = true;
    else if (unlogged.length) asking = true;
    else location.hash = '/review';
  }
  async function skipRest() {
    toSkip = unlogged.length;
    skipping = true;
    failed = '';
    const w = week!, last = dayOf(new Date(new Date(`${w.started}T12:00`).getTime() + 6 * 86_400_000));
    // Each on its planned day, else the week's last: the LogBook keeps them in the week they belong to.
    await Promise.all(unlogged.map((i) =>
      saveLog(w, { week_item_id: i.id, done: false, rpe: null, actual: {}, note: null, flexibility: null, logged_at: loggedAt(dateOfDay(w.started, i.day) ?? last, null) })));
    if (await outbox.flush()) {
      failed = 'Couldn’t save. Check your connection and try again.';
      asking = false; // they're skipped now, waiting to sync: "Finish week" again once they are
      skipping = false;
      return;
    }
    location.hash = '/review';
  }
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
  /** A day's exercises: in the place they were given, else in the block's order (climbing first, cardio last: coach-core/src/order.ts). */
  const on = (day: number | null) => week!.items.filter((i) => (i.day ?? null) === day)
    .sort((a, b) => (a.day_order ?? 999) - (b.day_order ?? 999) || rank(a.exercise_id) - rank(b.exercise_id) || a.session_no - b.session_no);
  const today = (new Date().getDay() + 6) % 7 + 1; // 1 = Monday
  /** The 7 days in the week's order, from its day 1 (1 = Monday). */
  const firstWeekday = $derived(pace?.firstWeekday ?? 0);
  const weekDays = $derived(Array.from({ length: 7 }, (_, k) => ((firstWeekday + k) % 7) + 1));
  const place = (day: number) => (day - 1 - firstWeekday + 7) % 7; // 0 to 6 in the week's order

  // ------------------------------------------------------------ auto-plan: the block's tips, a new week each tap
  let planError = $state('');
  type Change = { id: string; day: number | null; day_order: number | null };
  /** The last move or auto-plan, for a few seconds: "Moved to Wednesday · Undo". */
  let undo = $state<{ text: string; back: Change[]; id?: string } | null>(null);
  let undoTimer: ReturnType<typeof setTimeout> | undefined;
  /** A move that can't be made, for a few seconds: "Not yet: Friday hasn't come". */
  let refused = $state('');
  let refusedTimer: ReturnType<typeof setTimeout> | undefined;
  /** Saves a new plan; with `offer`, the change can be undone for a few seconds. With `byHand` false (Auto-plan),
      no log changes date: only a move someone makes moves what they did (review of report e3bbf859). */
  async function save(changes: Change[], offer?: { text: string; id?: string }, byHand = true) {
    // What is done is logged on its planned day, so it follows the card; a later day can't be done yet (owner, report e3bbf859).
    const now = dayOf(new Date());
    const redate = changes.flatMap((c) => {
      const i = week!.items.find((x) => x.id === c.id)!, date = dateOfDay(week!.started, c.day);
      return byHand && date && (i.day ?? null) !== c.day ? [{ c, date }] : [];
    });
    const tooSoon = redate.find((r) => week!.logs[r.c.id]?.done && r.date > now);
    clearTimeout(refusedTimer);
    refused = '';
    if (tooSoon) {
      refused = `Not yet: ${DAYS[tooSoon.c.day! - 1]} hasn’t come`;
      undo = null;
      refusedTimer = setTimeout(() => (refused = ''), 4000);
      return;
    }
    const before = changes.map((c) => { const i = week!.items.find((x) => x.id === c.id)!; return { i, day: i.day ?? null, day_order: i.day_order ?? null }; });
    for (const c of changes) Object.assign(week!.items.find((x) => x.id === c.id)!, { day: c.day, day_order: c.day_order });
    planError = '';
    clearTimeout(undoTimer);
    undo = offer ? { ...offer, back: before.map((b) => ({ id: b.i.id, day: b.day, day_order: b.day_order })) } : null;
    if (undo) undoTimer = setTimeout(() => (undo = null), 6000);
    try {
      await savePlan($state.snapshot(week) as Week, changes);
      // Read now, not before the save: an earlier move may have changed it meanwhile (a quick Undo).
      for (const { c, date } of redate) {
        const log = week!.logs[c.id];
        if (!log?.done || dayOf(log.logged_at) === date || date > now) continue;
        const { pending: _, ...rest } = $state.snapshot(log);
        void saveLog(week!, { ...rest, logged_at: loggedAt(date, log.logged_at) });
      }
    } catch {
      for (const b of before) Object.assign(b.i, { day: b.day, day_order: b.day_order });
      undo = null;
      planError = 'Couldn’t save the plan. Check your connection and try again.';
    }
  }
  function takeBack() {
    tap('undo');
    const u = undo;
    if (!u) return;
    void save(u.back);
    if (u.id) void show(u.id);
  }
  /** A card that just moved: brought into view if it's off screen, and lit up for a moment. */
  let landed = $state<string | null>(null);
  async function show(id: string) {
    await tick();
    const el = document.querySelector(`[data-item="${id}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 60 || r.bottom > innerHeight - 140)
      el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    landed = id;
    setTimeout(() => { if (landed === id) landed = null; }, 1200);
  }
  const whereTo = (day: number | null) => `Moved to ${day ? DAYS[day - 1] : 'Not planned'}`;
  function planWeek() {
    tap('auto_plan');
    const w = week!;
    // What is logged (done or skipped) stays on its day; the rest goes from today to the week's end.
    const loggedDay = (i: Item) => i.day ?? (new Date(w.logs[i.id].logged_at).getDay() + 6) % 7 + 1;
    // Logged outside the week's 7 days (late, or before the week by the old app), not planned: no day of the plan has
    // its date, so it stays "Not planned" and the plan never disagrees with the LogBook (owner, 2026-12-18).
    const last = w.started ? dayOf(new Date(new Date(`${w.started}T12:00`).getTime() + 6 * 86_400_000)) : undefined;
    const outside = (i: Item) => !i.day && !!w.logs[i.id] && !!w.started && (dayOf(w.logs[i.id].logged_at) < w.started || dayOf(w.logs[i.id].logged_at) > last!);
    const placed = w.items.filter((i) => !outside(i));
    const from = pace && pace.day <= 7 ? pace.day - 1 : 0;
    const plan = autoplan({
      theme: deload ? 'deload' : w.program.theme,
      items: placed.map((i) => {
        const ex = nameOf(i.exercise_id)!;
        return { id: i.id, exercise_id: i.exercise_id, minutes: itemMinutes(w, i), role: roleOf({ ...ex, focus: ex.library?.focus }),
          rank: rank(i.exercise_id) * 10 + i.session_no, fixed: w.logs[i.id] ? place(loggedDay(i)) : undefined };
      }),
      open: [0, 1, 2, 3, 4, 5, 6].filter((k) => k >= from),
      current: Object.fromEntries(placed.map((i) => [i.id, i.day ? place(i.day) : null])),
    });
    void save(placed.map((i) => ({ id: i.id, day: weekDays[plan[i.id].day], day_order: plan[i.id].order })), { text: 'Week planned' }, false);
  }

  // ------------------------------------------------------------ dragging a card by its grip, to a day or a place in one
  let drag = $state<{ id: string; x: number; y: number; to: { day: number | null; before: string | null; square?: boolean } | null } | null>(null);
  let start: { id: string; x: number; y: number } | null = null;
  /** A card whose grip was tapped (or chosen with the keyboard): the day squares wait for a day. */
  let picked = $state<string | null>(null);
  const moving = $derived(drag?.id ?? picked);
  /** Moves a card to the end of a day (null: not planned). */
  function moveTo(id: string, day: number | null) {
    tap('move_card');
    const item = week!.items.find((i) => i.id === id)!;
    const from = item.day ?? null;
    picked = null;
    if (from === day) return;
    const changes = [...on(day), item].map((i, k) => ({ id: i.id, day, day_order: day ? k : null }));
    changes.push(...on(from).filter((i) => i.id !== id).map((i, k) => ({ id: i.id, day: from, day_order: from ? k : null })));
    void save(changes, { text: whereTo(day), id });
    void show(id);
  }
  function grab(e: PointerEvent, id: string) {
    if (e.button !== 0 || !e.isPrimary) return;
    e.preventDefault();
    start = { id, x: e.clientX, y: e.clientY };
    addEventListener('pointermove', moved);
    addEventListener('pointerup', dropped);
    addEventListener('pointercancel', stop);
  }
  function targetAt(x: number, y: number) {
    const el = document.elementFromPoint(x, y);
    const square = el?.closest<HTMLElement>('[data-drop]');
    if (square) return { day: Number(square.dataset.drop) || null, before: null, square: true };
    const card = el?.closest<HTMLElement>('[data-item]');
    const group = el?.closest<HTMLElement>('[data-day]');
    if (!group) return drag?.to ?? null;
    const day = Number(group.dataset.day) || null;
    if (!card || card.dataset.item === drag?.id) return { day, before: card ? drag!.to?.before ?? null : null };
    const list = on(day).filter((i) => i.id !== drag?.id);
    const r = card.getBoundingClientRect();
    const k = list.findIndex((i) => i.id === card.dataset.item);
    return { day, before: y < r.top + r.height / 2 ? card.dataset.item! : list[k + 1]?.id ?? null };
  }
  function moved(e: PointerEvent) {
    if (!start) return;
    if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    drag = { id: start.id, x: e.clientX, y: e.clientY, to: null };
    drag.to = targetAt(e.clientX, e.clientY);
  }
  function dropped() {
    const d = drag, tapped = start && !drag ? start.id : null;
    stop();
    if (tapped) { picked = picked === tapped ? null : tapped; return; }
    if (!d?.to) return;
    if (d.to.square) return moveTo(d.id, d.to.day);
    const item = week!.items.find((i) => i.id === d.id)!;
    const from = item.day ?? null;
    const list = on(d.to.day).filter((i) => i.id !== d.id);
    const at = d.to.before ? list.findIndex((i) => i.id === d.to!.before) : list.length;
    list.splice(at < 0 ? list.length : at, 0, item);
    const changes = list.map((i, k) => ({ id: i.id, day: d.to!.day, day_order: d.to!.day ? k : null }));
    if (from !== d.to.day) changes.push(...on(from).filter((i) => i.id !== d.id).map((i, k) => ({ id: i.id, day: from, day_order: from ? k : null })));
    if (changes.every((c) => { const i = week!.items.find((x) => x.id === c.id)!; return (i.day ?? null) === c.day && (i.day_order ?? null) === c.day_order; })) return; // put back where it was
    tap('move_card');
    void save(changes, { text: from === d.to.day ? 'Moved' : whereTo(d.to.day), id: d.id });
    void show(d.id);
  }
  function stop() {
    start = null;
    drag = null;
    removeEventListener('pointermove', moved);
    removeEventListener('pointerup', dropped);
    removeEventListener('pointercancel', stop);
  }
  // The page never scrolls by itself during a drag: a far day is reached with its square (decision 2026-12-18).
  onMount(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') picked = null; };
    addEventListener('keydown', key);
    return () => { clearTimeout(undoTimer); stop(); removeEventListener('keydown', key); };
  });
  const dragged = $derived(drag ? week?.items.find((i) => i.id === drag!.id) : undefined);
  const movingItem = $derived(moving ? week?.items.find((i) => i.id === moving) : undefined);
</script>

<Nav current="week" /><Me />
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
{:else if when === 'inactive'}
  <!-- Past day 14 without finishing the week: the block starts again (owner, decision 2026-12-18-weeks-of-seven-days). -->
  <section>
    <div class="title"><h1>{deload ? 'Deload' : blockLabel(week.program)}</h1><BlockGuide theme={week.program.theme} {deload} /><span class="when">Stopped in {deload ? 'the deload week' : `week ${week.weekNo}`}</span></div>
    <p class="line">It’s been a while.</p>
    <p class="small">{deload ? 'Your logs stay in your LogBook.' : `Start again from week 1, ${restartWords}. Your logs stay in your LogBook.`}</p>
  </section>
  <button class="primary wide" style="margin-top:12px" disabled={restarting} onclick={deload ? endDeload : restart}>{deload ? 'Choose your next block' : `Restart ${blockLabel(week.program)}`}</button>
  {#if failed}<p class="error" role="alert">{failed}</p>{/if}
{:else}
  <section>
    <div class="spread" class:open={wholeGoal}>
      <span class="top"><button class="program" onclick={() => (location.hash = '/program')} aria-label={`Training program ${week.program.cycle.name}`}>{week.program.cycle.name}</button>{#if week.program.cycle.goal?.trim()}<span class="dot">·</span><button class="goal" class:whole={wholeGoal} aria-expanded={wholeGoal} aria-label={`Goal: ${week.program.cycle.goal}`} onclick={() => (wholeGoal = !wholeGoal)}>{week.program.cycle.goal}</button>{/if}</span>
      <button class="icon" aria-label="Edit week" title="Edit week" onclick={() => (location.hash = '/editor')}><Icon name="pencil" size={20} /></button>
    </div>
    <div class="title"><h1>{deload ? 'Deload' : blockLabel(week.program)}</h1><BlockGuide theme={week.program.theme} {deload} /><span class="when">{#if deload}After {week.program.theme === 'custom' ? blockLabel(week.program) : THEME_LABEL[week.program.theme].toLowerCase()}{:else}Week {week.weekNo} of {week.program.weeks}{/if}</span></div>
    {#if week.items.length}
      {#if when === 'late'}<p class="isover">{deload ? 'Deload week is over.' : `Week ${week.weekNo} is over.`}</p>{:else}<p class="label">Trained this week</p>{/if}
      <div class="trained">
        <span class="big">{hm(minutes.done)} <span>of {hm(minutes.total)}</span></span>
        {#if when === 'waiting'}<span class="status" title={`${nameOfWeek(week.weekNo)} starts ${dayWords(week.started!)}`}>Starts {weekday(week.started!)}</span>
        {:else if pace}<span class="status" class:late={pace.state === 'behind' || pace.state === 'late'} title={pace.text}>{pace.short}</span>{/if}
      </div>
      <div class="days" role="img" aria-label={`${hm(minutes.done)} of ${hm(minutes.total)} trained${pace && when !== 'waiting' ? `, day ${pace.day}${pace.day <= 7 ? ' of 7' : ''}. ${pace.text}` : ''}`}>
        {#each Array.from({ length: 7 }, (_, d) => d) as d (d)}
          <span class="seg"><i class:late={when !== 'waiting' && (pace?.state === 'behind' || pace?.state === 'late')} style:width={`${Math.max(0, Math.min(1, minutes.total ? (minutes.done * 7) / minutes.total - d : 0)) * 100}%`}></i></span>
        {/each}
        {#each Array.from({ length: 7 }, (_, d) => d) as d (d)}
          <span class="letter" class:today={when !== 'waiting' && pace?.day === d + 1}>{'MTWTFSS'[((pace?.firstWeekday ?? 0) + d) % 7]}</span>
        {/each}
      </div>
      {#if when === 'late'}<p class="small">{unlogged.length ? `${unlogged.length} not logged` : 'Every exercise logged'}</p>
      {:else if when !== 'waiting'}<p class="small">{expected.length - done ? `${expected.length - done} exercise${expected.length - done === 1 ? '' : 's'} left` : 'Every exercise done'}</p>{/if}
    {/if}
  </section>

  {#if when === 'late'}
    {#if asking}
      <div class="card">
        <p>{askCount} exercise{askCount === 1 ? ' isn’t' : 's aren’t'} logged. Finish week {week.weekNo} and count {askCount === 1 ? 'it' : 'them'} as skipped?</p>
        <div class="row"><button class="primary" disabled={!canFinish || skipping} onclick={skipRest}>Yes, finish</button><button class="link" onclick={() => (asking = false)}>Not yet</button></div>
        {#if failed}<p class="error" role="alert">{failed}</p>{/if}
      </div>
    {:else if ending}
      <div class="card">
        <p>Finish your deload week and choose your next block?</p>
        <div class="row"><button class="primary" disabled={!canFinish} onclick={endDeload}>Yes, finish</button><button class="link" onclick={() => (ending = false)}>Not yet</button></div>
        {#if failed}<p class="error" role="alert">{failed}</p>{/if}
      </div>
    {:else}
      <button class="primary wide" disabled={!canFinish} onclick={finishLate}>{!canFinish ? 'Sync logs to finish the week' : deload ? 'Finish deload week' : `Finish week ${week.weekNo}`}</button>
      {#if failed}<p class="error" role="alert">{failed}</p>{/if}
    {/if}
    <p class="past"><span>Past week · {dayRange(week.started!)}</span></p>
  {:else}
  <!-- Not in a week that is over: it's to be finished, not planned; achievements go in the new week, with any date (owner, 2026-12-21). -->
  <div class="tools">
    <button class="plan" onclick={planWeek}><Icon name="shuffle" size={18} />Auto-plan week</button>
    <button class="round" aria-label="Add achievement" title="Add achievement" onclick={() => (location.hash = '/achievement')}><Icon name="trophy" size={20} /></button>
  </div>
  {/if}
  {#if planError}<p class="error" role="alert">{planError}</p>{/if}

  {#if syncState.pending > 0}
    <p class="muted">⏳ {syncState.pending} log{syncState.pending === 1 ? '' : 's'} waiting to sync{syncState.offline ? ' (no connection)' : ''}
      <button class="link" onclick={() => outbox.flush()}>Retry</button></p>
  {:else if week.fromCache}
    <p class="muted">Offline: last saved copy.</p>
  {/if}

  {#snippet day(d: number | null)}
    {@const items = on(d)}
    {@const date = d ? dateOfDay(week!.started, d) : null}
    <div class="day" class:over={drag?.to?.day === d} role="group" aria-label={d ? DAYS[d - 1] : 'Not planned'} data-day={d ?? 0}>
      <h2>{d ? DAYS[d - 1] : 'Not planned'}{#if date}<span class="date">{shortDay(date)}</span>{/if}{#if d === today && when === 'running'}<span class="tag">Today</span>{/if}{#if items.length}<span class="time">{formatMinutes(minutesOf(week!, items))}</span>{/if}</h2>
      {#each items as item (item.id)}
        {@const ex = nameOf(item.exercise_id)!}
        <div data-item={item.id} class="slot" class:lifted={moving === item.id} class:landed={landed === item.id} class:before={drag?.to?.day === d && drag?.to?.before === item.id}>
          <ItemCard week={week!} {item} exercise={ex} lastNote={sessionPlace(item, week!.items, firstWeekday) === 1 ? week!.lastNotes[ex.id] : undefined} {myId} bind:comments={comments[item.id]} ondrag={(e) => grab(e, item.id)} onpick={() => (picked = item.id)} closed={when === 'waiting'} />
        </div>
      {:else}
        {#if d && drag?.to?.day !== d}<p class="rest">Rest</p>{/if}
      {/each}
      {#if drag?.to?.day === d && !drag?.to?.before}<div class="end" aria-hidden="true"></div>{/if}
    </div>
  {/snippet}
  {#if on(null).length}{@render day(null)}{/if}
  {#each weekDays as d (d)}{@render day(d)}{/each}
  {#if movingItem}
    {@const name = nameOf(movingItem.exercise_id)?.name}
    {#if picked}<button class="away" aria-label="Cancel" onclick={() => (picked = null)}></button>{/if}
    <div class="squares" role="group" aria-label={`Move ${name} to`} transition:fly={{ y: 80, duration: 180 }}>
      {#if picked}<p>Move <strong>{name}</strong> to</p>{/if}
      <div class="row7">
        {#each weekDays as d (d)}
          {@const items = on(d).filter((i) => i.id !== movingItem.id)}
          <button data-drop={d} class:here={movingItem.day === d} class:over={drag?.to?.square && drag.to.day === d} class:today={d === today && when === 'running'}
            aria-label={DAYS[d - 1]} onclick={() => moveTo(movingItem.id, d)}>
            <b>{DAYS[d - 1][0]}</b><small>{items.length ? formatMinutes(minutesOf(week!, items)) : 'Rest'}</small>
          </button>
        {/each}
      </div>
      {#if movingItem.day}<button class="link unplan" class:over={drag?.to?.square && drag.to.day === null} data-drop="0" onclick={() => moveTo(movingItem.id, null)}>Not planned</button>{/if}
    </div>
  {/if}
  {#if undo && !movingItem}
    <div class="undo" role="status" transition:fly={{ y: 20, duration: 160 }}>{undo.text}<button class="link" onclick={takeBack}>Undo</button></div>
  {:else if refused && !movingItem}
    <div class="undo" role="alert" transition:fly={{ y: 20, duration: 160 }}>{refused}</div>
  {/if}
  {#if drag && dragged}<div class="ghost" style:left={`${drag.x}px`} style:top={`${drag.y}px`}>{nameOf(dragged.exercise_id)?.name}</div>{/if}

  {#if when === 'late'}
    <!-- Finished from under the card. -->
  {:else if ending}
    <div class="card">
      <p>Finish your deload week and choose your next block?</p>
      <div class="row"><button class="primary" disabled={!canFinish} onclick={endDeload}>Yes, finish</button><button class="link" onclick={() => (ending = false)}>Not yet</button></div>
      {#if failed}<p class="error" role="alert">{failed}</p>{/if}
    </div>
  {:else if when === 'waiting'}
    <p class="muted next">{nameOfWeek(week.weekNo)} starts {dayWords(week.started!)}</p>
  {:else}
  <button class="primary wide" style="margin-top:12px" disabled={!canFinish || notYet} onclick={() => { if (deload) ending = true; else location.hash = '/review'; }}>
    {!canFinish ? 'Sync logs to finish the week' : deload ? 'Finish deload week' : 'Finish week'}
  </button>
  {#if notYet}<p class="muted next">Log or skip every exercise to finish before {dayEight}</p>{/if}
  {/if}
{/if}

<style>
  .tools { display: flex; gap: 10px; }
  .plan { flex: 1; display: flex; align-items: center; justify-content: center; gap: 8px; }
  .day h2 .time { margin-left: auto; }
  .rest { margin: 0 2px 4px; font-size: 13px; color: #9a9ca6; }
  .slot { position: relative; }
  .squares { position: fixed; z-index: 6; left: 0; right: 0; bottom: 0; max-width: 480px; margin: 0 auto; background: #fff; border-radius: 18px 18px 0 0;
    padding: 12px 14px calc(14px + env(safe-area-inset-bottom)); box-shadow: 0 -10px 30px rgb(23 24 28 / 0.14); }
  .squares p { margin: 0 0 10px; font-size: 14px; text-align: center; }
  .row7 { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px; }
  .row7 button { display: grid; gap: 2px; place-items: center; height: 58px; padding: 0; border-radius: 12px; background: var(--field); color: var(--text); }
  .row7 b { font-size: 15px; font-weight: 600; }
  .row7 small { font-size: 11px; color: var(--muted); white-space: nowrap; }
  .row7 .today b { text-decoration: underline; text-underline-offset: 3px; }
  .row7 .here { box-shadow: inset 0 0 0 2px var(--line); }
  .row7 .over { background: var(--text); color: #fff; }
  .row7 .over small { color: #c9cbd3; }
  .unplan { display: block; margin: 8px auto 0; font-size: 14px; padding: 6px 14px; border-radius: 10px; }
  .unplan.over { background: var(--text); color: #fff; }
  .away { all: unset; position: fixed; inset: 0; z-index: 5; }
  .slot.lifted { opacity: 0.35; }
  .slot.landed > :global(*) { animation: landed 1.2s ease-out; }
  @keyframes landed { from { box-shadow: 0 0 0 3px var(--text); } to { box-shadow: 0 0 0 3px transparent; } }
  @media (prefers-reduced-motion: reduce) { .slot.landed > :global(*) { animation: none; } }
  /* Small, above the tab bar, for a few seconds after a move. */
  .undo { position: fixed; z-index: 6; left: 0; right: 0; width: fit-content; margin: 0 auto; bottom: calc(76px + env(safe-area-inset-bottom)); display: flex; align-items: center; gap: 14px;
    background: var(--text); color: #fff; border-radius: 20px; padding: 6px 6px 6px 16px; font-size: 14px; white-space: nowrap; box-shadow: 0 8px 20px rgb(23 24 28 / 0.18); }
  .undo .link { color: #fff; font-weight: 600; min-height: 32px; padding: 4px 10px; }
  /* Where the card will go: a line before this card, or at the end of the day. */
  .slot.before::before, .end { content: ''; display: block; height: 3px; border-radius: 2px; background: var(--text); margin: 6px 0 -2px; }
  .ghost { position: fixed; z-index: 10; pointer-events: none; transform: translate(-50%, calc(-100% - 28px)); /* above the finger, so the place under it shows */ background: var(--card); border-radius: 12px; padding: 10px 14px; font-size: 14px; font-weight: 500;
    box-shadow: 0 14px 30px rgb(23 24 28 / 0.22); white-space: nowrap; }
  .round { width: 44px; height: 44px; padding: 0; flex: none; border-radius: 50%; display: grid; place-items: center; }
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; margin-bottom: 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  .title { display: flex; align-items: center; }
  h2 { display: flex; align-items: center; gap: 8px; }
  h2 .tag { font-weight: 500; }
  h2 .time { font-size: 14px; font-weight: 400; color: var(--muted); }
  section h1 { font-size: 20px; margin: 2px 0 4px; }
  section .spread { font-size: 14px; color: #c9cbd3; }
  section .icon { color: #fff; margin-right: -10px; }
  .program { all: unset; cursor: pointer; flex: none; }
  .top { display: flex; align-items: baseline; gap: 6px; min-width: 0; }
  .goal { all: unset; cursor: pointer; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .goal.whole { white-space: normal; }
  .spread.open { align-items: flex-start; }
  .spread.open .icon { margin-top: -10px; }
  .goal:focus-visible { outline: 2px solid #fff; outline-offset: 2px; border-radius: 4px; }
  .title .when { margin-left: auto; font-size: 14px; color: #c9cbd3; white-space: nowrap; padding-left: 10px; }
  .program:focus-visible { outline: 2px solid #fff; outline-offset: 2px; border-radius: 4px; }
  .label { margin: 14px 0 0; font-size: 12.5px; color: #c9cbd3; }
  .trained { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 2px 12px; margin-bottom: 10px; } /* the words on the right go under the time when they don't fit beside it */
  .big { font-size: 26px; font-weight: 600; line-height: 1.15; white-space: nowrap; }
  .big span { font-size: 14px; font-weight: 400; color: #c9cbd3; }
  .status { font-size: 13px; color: var(--green); white-space: nowrap; }
  .status.late { color: #ffb0b0; }
  .line { margin: 14px 0 2px; font-size: 18px; font-weight: 600; }
  .next { margin: 18px 0 4px; text-align: center; }
  /* The 7 days: each bar is a seventh of the week's time; the letters under them are the days. */
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 6px 4px; }
  .seg { position: relative; height: 6px; border-radius: 3px; overflow: hidden; background: rgb(255 255 255 / 0.18); }
  .seg i { position: absolute; inset: 0 auto 0 0; background: var(--green); }
  .seg i.late { background: var(--yellow); }
  .letter { text-align: center; font-size: 11.5px; line-height: 1; color: #8a8d96; }
  .letter.today { color: #fff; font-weight: 600; }
  .small { margin: 10px 0 0; font-size: 13px; color: #c9cbd3; }
  .isover { margin: 14px 0 2px; font-size: 20px; font-weight: 600; }
  h2 .date { font-size: 14px; font-weight: 400; color: var(--muted); margin-left: -2px; }
  /* Above the days of a week that is over: they're the past (owner, 2026-12-21). */
  .past { display: flex; align-items: center; gap: 10px; margin: 18px 0 4px; font-size: 12.5px; color: var(--muted); }
  .past::before, .past::after { content: ''; flex: 1; height: 1px; background: var(--line); }
</style>
