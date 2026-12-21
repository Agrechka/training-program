<script lang="ts">
  import { fade } from 'svelte/transition';
  import { canAdapt, canSplit, isClimbing, isDeload, rpeText, SIDES, tidy, withSides, type Values } from 'coach-core';
  import { DAYS, saveLog, clearLog, lastTime, syncState, tracksOfItem, type Week, type Item, type Exercise } from '../lib/data.svelte.ts';
  import { dayOf, loggedAt, longDay } from '../lib/dates.ts';
  import { draftsHere } from '../lib/drafts.ts';
  import { sessionPlace } from '../lib/order.ts';
  import { dateOfDay, firstWeekday } from '../lib/pace.ts';
  import { asksFlexibility, effort, formatShort, performed, reasonText, restText } from '../lib/values.ts';
  import { howTo, isRecommended } from '../lib/library.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Aim from './Aim.svelte';
  import LastTime from './LastTime.svelte';
  import { fitLine } from '../lib/fit-line.ts';
  import SetFields from './SetFields.svelte';
  import Comments from './Comments.svelte';
  import Icon from './Icon.svelte';
  import type { Comment } from '../lib/social.ts';

  // comments and myId are missing while offline.
  // ondrag: the grip on the right was pressed, to move the card; onpick: it was chosen with the keyboard (Week.svelte).
  // closed: nothing new can be logged (a week finished early, or one to come); what is logged can still be changed.
  let { week, item, exercise, lastNote, myId, comments = $bindable(), ondrag, onpick, closed = false }: {
    week: Week; item: Item; exercise: Exercise; lastNote?: string; myId?: string; comments?: Comment[]; ondrag?: (e: PointerEvent) => void; onpick?: () => void; closed?: boolean;
  } = $props();

  const log = $derived(week.logs[item.id]);
  const readOnly = $derived(closed && !log);
  const isSession = $derived(isClimbing(exercise));
  const tracks = $derived(tracksOfItem(exercise, item.target));
  const target = $derived(withSides(item.target, tracks));
  let open = $state(false);
  /** Numbers typed but not logged yet: kept on this phone until the circle or an RPE (owner, 2026-12-21). */
  let drafted = $state(0); // bumped when a draft is kept or dropped
  const hasDraft = $derived((void drafted, !!draftsHere().get(item.id)));
  let details = $state(false);
  let needsRpe = $state(false); // the circle was tapped without an RPE
  let actual = $state<Values>({});
  let rpe = $state<number | null>(null);
  let note = $state('');
  let flexibility = $state<number | null>(null);
  const today = () => dayOf(new Date());
  let day = $state(today());
  // Done is logged on the day it's planned for, and a later day can't be done yet (owner, report e3bbf859).
  // Read at the tap, so a page left open past midnight follows the new day.
  const plannedOn = () => dateOfDay(week.started, item.day);
  /** Not done yet, and its day hasn't come. One done before this rule on a later day stays editable. */
  const waiting = () => !!week.started && week.started > today(); // the week hasn't started
  const tooSoon = () => { const p = plannedOn(); return !log?.done && (waiting() || (p != null && p > today())); };
  /** The "Day" field: only a card that isn't planned has one. */
  const picks = () => !item.day || !week.started;
  /** The day a done log goes on: the one picked; else, once done, its own (only a move changes it); else its planned day. */
  const doneOn = () => (picks() ? day || today() : log?.done ? dayOf(log.logged_at) : plannedOn()!);
  let notYet = $state(false); // the circle or an RPE was tapped before the planned day
  /** A day picked before this week began: an exercise of this week is done in it (owner, 2026-12-18). */
  // A date already logged before the week (the old app had no limit) can stay: only a new one is checked.
  const tooEarly = () => picks() && !waiting() && !!week.started && !!day && day < week.started && !(log && dayOf(log.logged_at) === day);

  function expand() {
    if (open) flush(); // closing: what was typed is saved now
    open = !open;
    needsRpe = false;
    notYet = false;
    // A max set has no number yet: the boxes to fill in are there at once.
    details = !!item.target.max;
    if (open) {
      actual = structuredClone($state.snapshot(log?.done ? performed(target, log.actual) : target)) as Values;
      if (actual.max && !actual.by_set) {
        const empty = () => ({ added_kg: actual.added_kg ?? null, edge_mm: actual.edge_mm ?? null }), n = Array.from({ length: actual.sets ?? 1 });
        actual.by_set = actual.each_side ? SIDES.flatMap((side) => n.map(() => ({ side, ...empty() }))) : n.map(empty);
      }
      rpe = log?.rpe ?? null;
      note = log?.note ?? '';
      flexibility = log?.flexibility ?? null;
      day = log ? dayOf(log.logged_at) : today();
      plannedNumbers = changedNumbers();
      const d = log ? null : draftsHere().get(item.id);
      if (d) { actual = d.actual; note = d.note; flexibility = d.flexibility; day = d.day || day; details = true; }
      saved = keyOf();
    }
  }

  // Nothing needs a Save button: what is filled in saves itself, a moment after the last change.
  // Not yet logged: the RPE or the circle logs it. Numbers, a note or a day typed before that are a draft on this phone,
  // not "done" (owner, 2026-12-21). Once logged, changes save to the log.
  let saved = '';
  let plannedNumbers = '';
  let timer: ReturnType<typeof setTimeout> | undefined;
  let savedNow = $state(false);
  const keyOf = () => JSON.stringify([numbersOf(), note.trim(), day, flexibility]);
  const numbersOf = () => JSON.stringify(logged(actual));
  /** Only opening Left and Right isn't a number yet: it doesn't say the exercise was done. */
  const changedNumbers = () => JSON.stringify({ ...logged(actual), each_side: undefined });
  function autosave() {
    clearTimeout(timer);
    timer = undefined;
    const key = keyOf();
    if (key === saved) return;
    if (tooEarly()) return; // said under the day
    if (log && !log.done) { saveSkip(); saved = key; return; } // a skipped one keeps its note
    if (!log && rpe == null) { keepDraft(); saved = key; return; }
    if (rpe == null && !rpeOptional) return; // adaptive: the numbers wait for the RPE
    if (tooSoon()) { notYet = true; return; }
    store();
    saved = key;
    savedNow = true;
    setTimeout(() => (savedNow = false), 1500);
  }
  function flush() { if (timer) autosave(); }
  /** Not logged yet: what was typed stays on this phone. Back to the plan, with no note: nothing to keep. */
  function keepDraft() {
    const empty = changedNumbers() === plannedNumbers && !note.trim() && flexibility == null;
    if (empty) draftsHere().clear(item.id);
    else draftsHere().set(item.id, { actual: $state.snapshot(actual) as Values, note, flexibility, day });
    drafted++;
  }
  function dropDraft() { draftsHere().clear(item.id); drafted++; }
  $effect(() => {
    if (!open || !details) return;
    void [JSON.stringify(actual), note, day, flexibility]; // what to watch
    clearTimeout(timer);
    timer = setTimeout(autosave, 700);
  });
  $effect(() => () => flush()); // leaving the page

  // Without details, one tap on the RPE logs the target as done. The card stays open, to read what the number means.
  function tap(r: number) {
    rpe = r;
    needsRpe = false;
    clearTimeout(timer);
    timer = undefined;
    store();
    saved = keyOf();
  }
  // Adaptive: the RPE decides next week's target. Otherwise it's optional: a tap on the circle logs the target as done.
  const adaptive = $derived(exercise.coach_enabled && canAdapt(tracks, isSession, item.target));
  const rpeOptional = $derived(!adaptive);
  /** The circle of an open card: the same as Save. */
  function tick() {
    if (rpe == null && adaptive) needsRpe = true;
    else save();
  }
  function quickDone() {
    if (readOnly) return;
    if (tooSoon()) { notYet = true; return; }
    const d = draftsHere().get(item.id); // numbers typed earlier are what was done
    if (d?.day && picks()) day = d.day;
    void saveLog(week, { week_item_id: item.id, done: true, rpe: null, actual: logged(d?.actual ?? target), note: d?.note.trim() || null, flexibility: d?.flexibility ?? null, logged_at: loggedAt(doneOn(), undefined) });
    dropDraft();
  }
  /** Only what is logged: rest is part of the plan. */
  function logged(v: Values): Values {
    const { rest_s: _, ...rest } = $state.snapshot(v) as Values;
    return tidy(rest, tracks, true);
  }
  function store() {
    if (readOnly) return;
    if (rpe == null && !rpeOptional) return;
    if (tooSoon()) { notYet = true; return; }
    if (tooEarly()) return;
    void saveLog(week, { week_item_id: item.id, done: true, rpe, actual: logged(actual), note: note.trim() || null, flexibility, logged_at: loggedAt(doneOn(), log?.logged_at) });
    dropDraft();
  }
  function save() {
    clearTimeout(timer);
    timer = undefined;
    if (tooSoon()) { notYet = true; return; }
    if (tooEarly()) return;
    store();
    open = false;
  }
  function saveSkip() {
    if (readOnly) return;
    void saveLog(week, { week_item_id: item.id, done: false, rpe: null, actual: {}, note: note.trim() || null, flexibility: null, logged_at: loggedAt(day || today(), log?.logged_at) });
    dropDraft();
  }
  function skip() {
    needsRpe = false; // a skipped one needs no RPE
    clearTimeout(timer);
    timer = undefined;
    if (tooEarly()) return;
    saveSkip();
    open = false;
  }
  function clear() {
    clearTimeout(timer);
    timer = undefined;
    void clearLog(week, item.id);
    open = false;
  }

  const last = $derived(lastTime(week, item));
  const rest = $derived(isRecommended(exercise) ? '' : restText(item.target)); // theirs is in the description
  const sub = $derived([
    formatShort(item.type, log?.done ? performed(target, log.actual) : hasDraft ? performed(target, logged(draftsHere().get(item.id)?.actual ?? target)) : target),
    exercise.sessions_per_week > 1 ? `${sessionPlace(item, week.items, firstWeekday(week.started))}/${exercise.sessions_per_week}` : '',
  ].filter(Boolean).join(' · '));
</script>

<div class="card" class:skipped={log && !log.done && !open}>
  <div class="top">
  <button class="body" onclick={expand} aria-expanded={open}>
    <ExerciseIcon of={{ ...exercise, ...exercise.library }} />
    <span class="text">
      <strong>{exercise.name}</strong>
      <span class="muted">{sub}</span>
      {#if hasDraft && !log}<span class="draft">Not logged yet</span>{/if}
    </span>
    {#if comments?.length}<span class="count" aria-label={`${comments.length} comment${comments.length > 1 ? 's' : ''}`}><Icon name="message-circle" size={16} />{comments.length}</span>{/if}
    {#if log?.pending && syncState.pending > 0}<span title="Waiting to sync">⏳</span>{/if}
    {#if log?.done}<span class="rpe">{effort(log.rpe)}</span>
    {:else if log}<span class="muted">skipped</span>
    {:else if adaptive && !open && !closed}<span class="todo" aria-hidden="true"></span>{/if}
  </button>
  {#if !log && !closed && (rpeOptional || open)}<button class="tick" aria-label={`Mark ${exercise.name} done`} onclick={open ? tick : quickDone}></button>{/if}
  {#if ondrag}<button class="grip" title="Drag to move, or tap and choose a day" aria-label={`Move ${exercise.name}`} onpointerdown={ondrag} onclick={(e) => { if (e.detail === 0) onpick?.(); }}><Icon name="grip-vertical" size={20} /></button>{/if}
  </div>
  {#if notYet && tooSoon()}<p class="needs" role="alert" transition:fade={{ duration: 250 }}>{waiting() ? `Not yet: the week starts ${longDay(week.started!)}` : `Not yet: planned for ${DAYS[item.day! - 1]}`}</p>
  {:else if needsRpe && !(log && !log.done)}<p class="needs" role="alert" transition:fade={{ duration: 250 }}>Adaptive exercises require an RPE</p>{/if}

  {#if open}
    <div class="edit">
      {#if adaptive && item.reason}<p class="muted">{reasonText(item.reason)}</p>{/if}
      {#if lastNote}<p class="muted">Skipped last week: {lastNote}</p>{/if}
      {#if !isDeload(week.weekNo, week.program.weeks)}<Aim of={{ ...exercise, tracks: exercise.library?.tracks }} theme={week.program.theme} />{/if}
      <ExerciseInfo name={exercise.name} {...howTo(exercise, exercise.library)} />

      {#if rest}<p class="muted">Rest {rest}</p>{/if}

      {#if !readOnly}
      <div class="spread"><span class="muted">How hard was it?{rpeOptional ? ' (optional)' : ''}</span><span class="muted">RPE</span></div>
      <div class="chips" role="group" aria-label="RPE">
        {#each Array.from({ length: 10 }, (_, i) => i + 1) as r}
          <button class="chip" class:on={rpe === r} onclick={() => tap(r)} aria-label={`RPE ${r}`} aria-pressed={rpe === r}>{r}</button>
        {/each}
      </div>
      {#if rpe != null}{@const means = rpeText(rpe, tracks, isSession, actual)}
        <div class="scale" aria-hidden="true"><span class="mark" style:--r={rpe - 1}></span></div>
        <p class="means" aria-live="polite" use:fitLine={means} in:fade={{ duration: 150 }}>{means}</p>
      {/if}
      {#if last}<LastTime past={last} />{/if}

      {#if details}
        <SetFields id={item.id} bind:value={actual} {tracks} split={canSplit(exercise, tracks)} log />
        {#if asksFlexibility(exercise, item.type, tracks, item.target)}
          <label for={`${item.id}-flex`}>Flexibility (1 stiff, 5 loose)</label>
          <div class="chips five" id={`${item.id}-flex`}>
            {#each [1, 2, 3, 4, 5] as f}
              <button class="chip" class:on={flexibility === f} onclick={() => (flexibility = f)}>{f}</button>
            {/each}
          </div>
        {/if}
        {#if picks()}<!-- a planned one takes its day from the plan -->
          <label for={`${item.id}-day`}>Day</label>
          <input id={`${item.id}-day`} type="date" min={week.started} max={today()} bind:value={day} />
          {#if tooEarly()}<p class="needs" role="alert">Pick a day from {longDay(week.started!)}</p>{/if}
        {/if}
        <label for={`${item.id}-note`}>{isSession ? 'Session note' : 'Note'}</label>
        <textarea id={`${item.id}-note`} rows={isSession ? 3 : 2} bind:value={note}></textarea>
        {#if savedNow}<p class="saved" transition:fade={{ duration: 200 }}>Saved</p>{/if}
      {:else if log?.note}
        <p class="muted">“{log.note}”</p>
      {/if}
      {/if}
      <div class="row actions">
        {#if !readOnly}
        {#if !details}<button class="link" onclick={() => (details = true)}>{!tracks.length ? 'Add note' : isSession && !item.target.sets ? 'Time & note' : 'Numbers & note'}</button>{/if}
        {#if log && !log.done}<button class="link" onclick={clear}>Undo skip</button>
        {:else}
          <button class="link" onclick={skip}>Skip</button>
          {#if log}<button class="link" onclick={clear}>Clear</button>{/if}
        {/if}
        {/if}
        {#if exercise.library_id && !isRecommended(exercise)}
          <button class="link edit-ex" aria-label={`Edit ${exercise.name}`} title="Edit exercise"
            onclick={() => (location.hash = `/exercise/${exercise.library_id}`)}><Icon name="pencil" size={18} /></button>
        {/if}
      </div>
      {#if myId && comments}<Comments target={{ week_item_id: item.id }} ownerId={myId} {myId} bind:comments />{/if}
    </div>
  {/if}
</div>

<style>
  .count { display: inline-flex; align-items: center; gap: 4px; font-size: 13px; color: var(--muted); }
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; }
  .rpe { background: var(--green); border-radius: 10px; padding: 4px 10px; font-size: 13px; font-weight: 500; white-space: nowrap; }
  .top { display: flex; align-items: center; }
  /* Pressed and moved, it drags the card; a finger anywhere else scrolls. */
  .grip { flex: none; align-self: stretch; display: grid; place-items: center; width: 30px; height: auto; padding: 0; background: none; border-radius: 8px; margin: -10px -10px -10px 2px; color: #b3b5bd; cursor: grab; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
  /* The circle as a button: 44 px to tap, the same 22 px circle to see. */
  .tick { all: unset; flex: none; width: 44px; height: 44px; margin: -11px -7px -11px 0; display: grid; place-items: center; cursor: pointer; border-radius: 50%; }
  .tick::before { content: ''; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d5d6dc; box-sizing: border-box; }
  .tick:hover::before { border-color: var(--muted); }
  .tick:focus-visible { outline: 2px solid var(--text); }
  .saved { margin: 6px 0 0; font-size: 12.5px; color: var(--muted); text-align: right; }
  .draft { display: block; font-size: 12px; color: var(--muted); font-style: italic; }
  .needs { margin: 4px 4px 0 0; text-align: right; font-size: 12px; color: #c62f2f; }
  .todo { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d5d6dc; flex: none; margin-right: 4px; }
  .chips { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; margin-top: 6px; }
  .chips.five { grid-template-columns: repeat(5, 1fr); }
  .chip { padding: 0; min-height: 44px; border-radius: 10px; font-size: 15px; }
  .chip.on { background: var(--text); color: #fff; }
  /* What the tapped RPE means: under a thin line, a short black mark under the number tapped; the words below, on one line (fit-line.ts). */
  .scale { position: relative; margin-top: 8px; border-top: 1px solid var(--line); }
  .mark { position: absolute; top: -1.5px; height: 2px; border-radius: 1px; background: var(--text);
    /* Under chip r: the 10 chips share the width less the 9 gaps of 4px. */
    width: calc((100% - 36px) / 10 - 12px); left: calc(((100% - 36px) / 10 + 4px) * var(--r) + 6px); transition: left 0.2s ease; }
  .means { margin: 7px 0 0; color: rgb(23 24 28 / 0.7); line-height: 1.35; overflow: hidden; }
  .skipped { opacity: 0.6; }
  .edit { margin-top: 12px; }
  .actions { margin-top: 12px; gap: 16px; }
  .edit-ex { margin-left: auto; }
</style>
