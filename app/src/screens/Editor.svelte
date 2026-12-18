<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    blockLabel, buildProtocol, withSides, canSplit, CATALOG, LIMITS, lastPhase, CLIMB_DEFAULT, CLIMB_MAX, CLIMB_MIN, DELOAD_TEXT, inOrder, isDeload, canAdapt, isClimbing, isOptional, nextPhase, openPhases, PHASE_ORDER, PHASES, swapFor, THEME_LABEL, tidy, tracksFor,
    type Theme, type Values,
  } from 'coach-core';
  import { dayOf, dayWords, longDay, nextMonday, weekdayOf } from '../lib/dates.ts';
  import { startDeload } from '../lib/deload.ts';
  import BlockGuide from './BlockGuide.svelte';
  import Danger from './Danger.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { createProgram, currentCycle, deleteBlock, renameBlock, lastTimes, loadWeek, previousExercises, rhythmStart, saveWeekExercises, targetOf, type Cycle, type NewExercise, type Past, type Week } from '../lib/data.svelte.ts';
  import { addFromCatalog, asBlockExercise, copyExercise, entryFor, howTo, isRecommended, isSame, myExercises, protocolExercises, shortOf, type LibraryExercise } from '../lib/library.ts';
  import ExerciseForm from './ExerciseForm.svelte';
  import ExercisePicker, { type Pick } from './ExercisePicker.svelte';
  import { blockWeekTotal, sessionTime } from '../lib/time.ts';
  import Icon from './Icon.svelte';
  import Aim from './Aim.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import LastTime from './LastTime.svelte';
  import SetFields from './SetFields.svelte';
  import { asTracked, formatTarget } from '../lib/values.ts';
  import { fitLine } from '../lib/fit-line.ts';
  import { tap } from '../lib/taps.ts';

  let { phase: wanted }: { phase?: string } = $props(); // chosen on the training program
  let week = $state<Week | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state('');

  // New block
  let cycle = $state<Cycle | null>(null);
  let theme = $state<Theme>('general');
  // The deload week can be changed too (the owner's choice, 2026-12-18); swaps then come from light exercises.
  const deloadWeek = $derived(week ? isDeload(week.weekNo, week.program.weeks) : false);
  // A custom block: starts empty, any time, with a name of its own (null: "Custom").
  let name = $state('');
  const custom = $derived((week?.program.theme ?? theme) === 'custom');
  let weeks = $state(4);
  // A new rhythm (the first block, or after a break): the first Monday is suggested, since every week and every
  // block after it starts on that weekday (owner, decision 2026-12-18-start-on-a-monday).
  const today = dayOf(new Date());
  const monday = nextMonday(today);
  let startDate = $state(monday);
  let otherDay = $state(false);
  /** Set when the block keeps the rhythm of the one before: its fixed day 1 (decision 2026-12-18-weeks-of-seven-days). */
  let fixedStart = $state<string | null>(null);
  let about = $state<HTMLDialogElement>();
  let exercises = $state<NewExercise[]>([]);
  let library = $state<LibraryExercise[]>([]);
  let own = $state(false); // without the protocol
  let previous = $state<NewExercise[]>([]);
  let climbs = $state(CLIMB_DEFAULT); // climbing sessions a week
  // Exercises the protocol put there: it may replace them. What I added myself stays.
  let drawn: string[] = [];
  // Within one phase: what I removed doesn't come back, and typed weights are remembered.
  let filled = '';
  let removed = new Set<string>();
  const typed = new Map<string, Values>();
  // Exercises of mine swapped in: which recommended one each stands in for.
  const standIn = new Map<string, string>();
  let opened = $state<NewExercise | null>(null);
  let picking = $state(false);
  // The exercise form, open in place: for an exercise of the block, or (no ex) a new one.
  let form = $state<{ id: string; name: string; ex: NewExercise | null } | null>(null);

  onMount(async () => {
    try {
      week = await loadWeek();
      if (week) {
        name = week.program.name ?? '';
        library = await myExercises();
        exercises = week.exercises.map((e) => ({
          id: e.id, name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
          coach_enabled: e.coach_enabled, sessions_per_week: e.sessions_per_week,
          target: { ...targetOf(week!, e) },
        }));
      } else {
        const [prev, lib, c] = await Promise.all([previousExercises(), myExercises(), currentCycle()]);
        if (!c) return void (location.hash = '/program');
        cycle = c;
        fixedStart = await rhythmStart(c.id).catch(() => null);
        if (fixedStart) startDate = fixedStart;
        const last = lastPhase(c.blocks.map((b) => b.theme)); // custom blocks don't count
        theme = wanted === 'custom' ? 'custom' : openPhases(last).find((t) => t === wanted) ?? nextPhase(last, c.climbing) ?? openPhases(last)[0];
        library = lib;
        previous = prev;
        if (theme === 'custom') { own = true; weeks = PHASES.custom.weeks; }
        // Same climbing volume as the last block.
        const n = prev.filter(isClimbing).reduce((sum, e) => sum + e.sessions_per_week, 0);
        if (n) climbs = Math.min(CLIMB_MAX, Math.max(CLIMB_MIN, n));
        await fill('new');
      }
    } catch (e) {
      error = (e as Error).message;
    }
    loaded = true;
  });

  const idOf = (e: { movement_key: string; type: string; grip?: string | null }) => [e.movement_key, e.type, e.grip ?? ''].join('|');
  const entryOf = (e: NewExercise) => library.find((l) => e.movement_key && isSame(l, { ...e, grip: e.grip ?? null }));
  const tracksOfEx = (e: NewExercise) => tracksFor({ ...e, tracks: entryOf(e)?.tracks }, e.target);
  const adapts = (e: NewExercise) => canAdapt(tracksOfEx(e), isClimbing(e), e.target);

  // The last time I did each exercise, looked up when it's opened. Missing offline.
  let past = $state<Record<string, Past | null>>({});
  $effect(() => {
    const ex = opened;
    if (!ex?.movement_key) return;
    const id = idOf(ex);
    if (id in past) return;
    void lastTimes([{ ...ex, id }]).then((p) => (past[id] = p[id] ?? null), () => {});
  });
  let often = $state(false); // "1× a week" opened
  const catalogOf = (e: NewExercise) => CATALOG.find((c) => idOf(c) === idOf(e));

  /** Climbing first, cardio last. What I made is placed by its tags. */
  const sorted = (list: NewExercise[]) => inOrder(list, week?.program.theme ?? theme, (e) =>
    ({ ...e, focus: library.find((l) => isSame(l, { ...e, grip: e.grip ?? null }))?.focus }));

  /** The recommended description, or my own with its image. */
  function infoOf(ex: NewExercise) {
    const e = { ...ex, grip: ex.grip ?? null };
    const info = howTo(ex, ex.movement_key ? library.find((l) => isSame(l, e)) : null);
    return { ...info, short: shortOf({ ...e, description: info.description }) };
  }

  const open = $derived(cycle ? [...openPhases(lastPhase(cycle.blocks.map((b) => b.theme))), 'custom' as Theme] : []);
  function setPhase(t: Theme) {
    const was = theme;
    theme = t;
    if (t === 'custom') { if (was !== 'custom') start([]); weeks = PHASES[t].weeks; } // starts clean
    else if (was === 'custom') useProtocol();
    else if (own) weeks = PHASES[t].weeks;
    else void fill('new');
  }
  function start(list: NewExercise[]) {
    own = true;
    exercises = sorted(list);
  }
  function useProtocol() {
    own = false;
    exercises = [];
    filled = '';
    void fill('new');
  }

  let run = 0;
  /**
   * Fills in the protocol. 'new': another phase or style;
   * 'adjust': only the number of climbing sessions changed, so everything that can stays.
   */
  async function fill(why: 'new' | 'adjust') {
    if (!cycle || own) return;
    const { climbing } = cycle;
    const n = ++run;
    busy = true;
    error = '';
    weeks = why === 'new' ? PHASES[theme].weeks : weeks;
    const phase = `${theme}|${climbing}`;
    if (phase !== filled) { removed = new Set(); standIn.clear(); }
    const same = phase === filled;
    const here = $state.snapshot(exercises) as NewExercise[];
    for (const e of here) typed.set(idOf(e), e.target);
    const ids = (list: NewExercise[]) => list.flatMap((e) => catalogOf(e)?.id ?? standIn.get(idOf(e)) ?? []);
    const place = (e: NewExercise) => (drawn.includes(idOf(e)) ? drawn.indexOf(idOf(e)) : drawn.length);
    const plan = buildProtocol(theme, climbing, {
      sessions: climbs,
      // As planned, not as shown: the list is sorted by kind.
      keep: why === 'adjust' ? ids([...here].sort((a, b) => place(a) - place(b))) : [],
      avoid: [...ids(previous), ...(why === 'adjust' ? [] : ids(here))],
    }).filter((p) => !removed.has(idOf(p.exercise)));
    try {
      const next = await protocolExercises(plan, $state.snapshot(library) as LibraryExercise[]);
      if (n !== run) return; // the slider moved on
      for (const e of next) {
        const mine = same ? here.find((h) => idOf(h) === idOf(e)) : undefined;
        if (mine) Object.assign(e, mine, { sessions_per_week: e.sessions_per_week });
        const before = typed.get(idOf(e));
        for (const f of ['added_kg', 'edge_mm'] as const) if (e.target[f] != null && before?.[f] != null) e.target[f] = before[f];
      }
      if (why === 'adjust') for (const h of here) {
        const of = standIn.get(idOf(h));
        const i = of ? next.findIndex((e) => catalogOf(e)?.id === of) : -1;
        if (i >= 0) next[i] = { ...h, sessions_per_week: next[i].sessions_per_week };
      }
      const added = here.filter((e) => !drawn.includes(idOf(e)) && !next.some((x) => idOf(x) === idOf(e)));
      drawn = next.map(idOf);
      exercises = sorted([...next, ...added]);
      filled = phase;
    } catch (e) {
      if (n === run) error = (e as Error).message;
    }
    if (n === run) busy = false;
  }

  function swapOf(ex: NewExercise) {
    const mine = library.filter((l) => !isRecommended(l));
    const ownOf = (e: NewExercise) => mine.find((m) => isSame(m, { ...e, grip: e.grip ?? null }));
    const current = catalogOf(ex)?.id ?? ownOf(ex);
    return current ? swapFor(deloadWeek ? 'general' : week?.program.theme ?? theme, current, exercises.flatMap((e) => catalogOf(e)?.id ?? ownOf(e)?.id ?? []), mine) : null;
  }
  /** Another exercise of the same kind, in the same place and as often. */
  const swap = (ex: NewExercise) => attempt(async () => {
    const to = swapOf(ex);
    if (!to) return;
    typed.set(idOf(ex), $state.snapshot(ex.target) as Values);
    const times = { sessions_per_week: ex.sessions_per_week };
    const replaces = ex.replaces ?? ex.id;
    const next = 'own' in to
      ? { ...await asBlockExercise($state.snapshot(to.own) as LibraryExercise), ...times }
      : (await protocolExercises([{ ...to, ...times }], $state.snapshot(library) as LibraryExercise[]))[0];
    const place = catalogOf(ex)?.id ?? standIn.get(idOf(ex));
    standIn.delete(idOf(ex));
    if ('own' in to && place && drawn.includes(idOf(ex))) standIn.set(idOf(next), place);
    const before = typed.get(idOf(next));
    if (before) next.target = { ...before };
    removed.delete(idOf(next));
    drawn = drawn.map((id) => (id === idOf(ex) ? idOf(next) : id));
    if (replaces) next.replaces = replaces;
    const i = exercises.indexOf(ex);
    if (i >= 0) exercises[i] = next;
  });

  async function attempt(f: () => Promise<void>) {
    error = '';
    busy = true;
    try {
      await f();
    } catch (err) {
      error = (err as Error).message;
    }
    busy = false;
  }

  /** Adds it to the block, or opens it if it's already there. */
  function add(ex: NewExercise) {
    const there = exercises.find((e) => idOf(e) === idOf(ex));
    if (!there) exercises = sorted([...exercises, ex]);
    opened = there ?? exercises.find((e) => idOf(e) === idOf(ex))!;
    picking = false;
    void show(opened);
  }
  async function show(ex: NewExercise | null) {
    await tick();
    const i = ex ? exercises.indexOf(ex) : -1;
    if (i >= 0) document.querySelector(`[data-ex="${i}"]`)?.scrollIntoView({ block: 'center' });
  }
  const pick = (p: Pick) => attempt(async () => {
    if (p.from === 'catalog') return add((await protocolExercises([{ exercise: p.e, sessions_per_week: 1, target: p.e.target }], $state.snapshot(library) as LibraryExercise[]))[0]);
    const mine = p.from === 'climber' ? await copyExercise($state.snapshot(p.e) as typeof p.e) : p.e;
    if (p.from === 'climber') library.push(mine);
    add(await asBlockExercise($state.snapshot(mine) as LibraryExercise));
  });

  const edit = (ex: NewExercise) => attempt(async () => {
    const e = await entryFor($state.snapshot(ex) as NewExercise, $state.snapshot(library) as LibraryExercise[]);
    library = await myExercises();
    form = { id: e.id, name: '', ex };
    scrollTo(0, 0);
  });
  function openNew(name: string) {
    form = { id: 'new', name, ex: null };
    scrollTo(0, 0);
  }
  const saved = (e: LibraryExercise) => attempt(async () => {
    const ex = form!.ex;
    library = [...library.filter((l) => l.id !== e.id), e];
    if (ex) {
      const before = idOf(ex);
      Object.assign(ex, { name: e.name, discipline: e.discipline, grip: e.grip, target: asTracked(e, $state.snapshot(ex.target) as Values) });
      if (idOf(ex) !== before) {
        drawn = drawn.map((id) => (id === before ? idOf(ex) : id));
        const place = standIn.get(before);
        if (place && standIn.delete(before)) standIn.set(idOf(ex), place);
      }
      if (week) week = await loadWeek(); // its sessions changed too
    }
    const added = ex ? null : await asBlockExercise(e);
    form = null;
    if (added) add(added);
    else void show(ex);
  });
  function closeForm() {
    const ex = form?.ex ?? null;
    form = null;
    void show(ex);
  }


  function toggleRepeaters(ex: NewExercise) {
    const t = ex.target;
    ex.target = t.on_s != null
      ? { sets: t.sets, seconds: 10, added_kg: t.added_kg, edge_mm: t.edge_mm }
      : { sets: t.sets, on_s: 7, off_s: 3, reps_per_set: 6, added_kg: t.added_kg, edge_mm: t.edge_mm };
  }

  function valid(): boolean {
    if (exercises.some((e) => !(Number.isInteger(e.sessions_per_week) && e.sessions_per_week >= 1 && e.sessions_per_week <= LIMITS.maxTimesAWeek))) error = `Times a week must be 1 to ${LIMITS.maxTimesAWeek}.`;
    else if (!exercises.length) error = 'Add at least one exercise.';
    else return true;
    return false;
  }
  /** Recommended exercises first get an entry with their description and icon. It isn't added to my exercises. */
  async function prepared(): Promise<NewExercise[]> {
    const rows = ($state.snapshot(exercises) as NewExercise[]).map((e) => ({ ...e, target: tidy(e.target, tracksOfEx(e)) }));
    const mine = $state.snapshot(library) as LibraryExercise[];
    const added = new Set(rows.filter((e) => !e.id).flatMap((e) => catalogOf(e) ?? []));
    await Promise.all([...added].map((c) => addFromCatalog(c, mine)));
    return rows;
  }

  // In a running block: sessions already logged this week.
  const logged = (id?: string) => week ? week.items.filter((i) => i.exercise_id === id && week!.logs[i.id]) : [];
  const minSessions = (ex: NewExercise) => Math.max(1, ...logged(ex.id).map((i) => i.session_no));
  let removing = $state<NewExercise | null>(null);
  function remove(ex: NewExercise) {
    exercises.splice(exercises.indexOf(ex), 1);
    if (drawn.includes(idOf(ex))) removed.add(idOf(ex));
    const place = CATALOG.find((c) => c.id === standIn.get(idOf(ex)));
    if (place) removed.add(idOf(place));
    removing = null;
  }

  async function create() {
    error = '';
    if (!valid()) return;
    busy = true;
    try {
      const rows = await prepared();
      await createProgram({ theme, ...(theme === 'custom' ? { name: name.trim() } : {}), weeks, start_date: startDate, exercises: rows });
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  async function saveWeek() {
    if (!week) return;
    error = '';
    if (!valid()) return;
    if (exercises.some((e) => e.sessions_per_week < minSessions(e))) return void (error = 'You already logged more sessions than that this week.');
    busy = true;
    const rows = await prepared().catch((e) => void (error = (e as Error).message));
    if (rows) {
      try {
        if (custom && name.trim() !== (week.program.name ?? '')) await renameBlock(week.program.id, name);
        await saveWeekExercises($state.snapshot(week) as Week, rows);
        location.hash = '/';
      } catch (e) {
        error = (e as Error).message;
        rows.forEach((r, i) => (exercises[i].id = r.id)); // a retry won't add them twice
      }
    }
    busy = false;
  }
</script>

{#snippet list()}
  {#each exercises as ex, i}
    {@const info = infoOf(ex)}
    <div class="card" data-ex={i}>
      <div class="head">
        <button class="body" aria-expanded={opened === ex} onclick={() => { opened = opened === ex ? null : ex; often = false; }}>
          <ExerciseIcon of={library.find((l) => ex.movement_key && isSame(l, { ...ex, grip: ex.grip ?? null })) ?? ex} />
          <span class="text"><strong>{ex.name || 'New exercise'}</strong>
            <span class="muted">{[formatTarget(ex.type, withSides(ex.target, tracksOfEx(ex))), `${ex.sessions_per_week}× a week`, ex.target.minutes && !ex.target.sets ? '' : sessionTime(ex)].filter(Boolean).join(' · ')}</span>
            {#if opened !== ex && info.short}<span class="short">{info.short}</span>{/if}</span>
        </button>
        {#if !logged(ex.id).length && swapOf(ex)}<button class="icon" disabled={busy} onclick={() => swap(ex)} aria-label={`Swap ${ex.name} for another`} title="Swap for another"><Icon name="swap" size={20} /></button>{/if}
        <button class="icon" aria-expanded={removing === ex} onclick={() => (removing = removing === ex ? null : ex)} aria-label={`Remove ${ex.name}`}>✕</button>
      </div>
      {#if removing === ex}
        <p role="alert">{logged(ex.id).length ? 'Already logged this week. Remove it with this week’s log?' : 'Remove this exercise?'}</p>
        <div class="row">
          <button onclick={() => remove(ex)}>Remove</button>
          <button class="link" onclick={() => (removing = null)}>Keep</button>
        </div>
      {/if}
      {#if opened === ex}
      {#if theme && !deloadWeek}<Aim of={{ ...ex, tracks: entryOf(ex)?.tracks }} {theme} />{/if}
      <ExerciseInfo name={ex.name} description={info.description} image_path={info.image_path} />
      {#if past[idOf(ex)]}<LastTime past={past[idOf(ex)]!} />{/if}
      <SetFields id={`n-${i}`} bind:value={ex.target} tracks={tracksOfEx(ex)} split={canSplit(ex, tracksOfEx(ex))} own={!isRecommended(ex)}>
        <button type="button" class="link" aria-expanded={often} onclick={() => (often = !often)}>{ex.sessions_per_week}× a week</button>
      </SetFields>
      {#if often}<label for={`n-${i}-spw`}>Times a week</label><input id={`n-${i}-spw`} type="number" min="1" max={LIMITS.maxTimesAWeek} bind:value={ex.sessions_per_week} />{/if}
      {#if adapts(ex)}<label class="row adaptive"><input type="checkbox" style="width:auto" bind:checked={ex.coach_enabled} /> <span><span class="word">Adaptive:</span> next week adjusts to your RPE</span></label>{/if}
      <div class="row">
        {#if !isRecommended(ex)}<button disabled={busy} onclick={() => edit(ex)} aria-label={`Edit ${ex.name}`}><span class="with-icon"><Icon name="pencil" size={18} /> Edit exercise</span></button>{/if}
        {#if !ex.id && ex.type === 'HANG' && isRecommended(ex)}<button class="link" onclick={() => toggleRepeaters(ex)}>{ex.target.on_s != null ? 'One hang per set' : 'Several hangs per set'}</button>{/if}
      </div>
      {/if}
    </div>
  {/each}
  {#if picking}
    <ExercisePicker mine={library} {busy} failed={error} onpick={pick} onnew={openNew} onclose={() => (picking = false)} />
  {:else}
    <button class="wide" onclick={() => { error = ''; picking = true; }}>+ Add exercise</button>
  {/if}
{/snippet}

{#if form}
  {#key form}<ExerciseForm id={form.id} name={form.name} onsaved={saved} oncancel={closeForm} />{/key}
{:else}
<button class="link" onclick={() => (location.hash = '/')}>‹ Back</button>
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if week}
  <h1>{deloadWeek ? 'Edit deload week' : `Edit week ${week.weekNo}`}</h1>
  <p class="muted">{deloadWeek ? 'Only this week: keep it light. Past weeks don’t change.' : 'From this week on. Past weeks don’t change.'}</p>
  {#if custom}<label for="name">Name of the block</label><input id="name" maxlength="40" placeholder="Custom" bind:value={name} />{/if}
  <h2 class="total">Exercises <span class="time" use:fitLine={blockWeekTotal(exercises)}>{blockWeekTotal(exercises)}</span></h2>
  {@render list()}
  <Danger actions={[
    ...deloadWeek ? [] : [{ label: 'End block', ask: 'End the training of this block now? Your logs stay, and your deload week starts.', run: () => startDeload(week!.program.id) }],
    { label: 'Delete block', ask: 'Delete this block with everything you logged in it, and its comments?', run: () => deleteBlock(week!.program.id) },
  ]} />
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={saveWeek}>Save this week</button></div></div>
{:else if cycle}
  <h1>New block</h1>
  <p class="muted">{cycle.name} · {cycle.goal}</p>
  <div class="row" role="group" aria-label="Phase" style="gap:6px">
    {#each [...PHASE_ORDER, 'custom' as Theme] as t}<button class="pill" class:on={theme === t} aria-pressed={theme === t} disabled={busy || !open.includes(t)} onclick={() => setPhase(t)}>{THEME_LABEL[t]}{isOptional(t, cycle.climbing) ? ' (optional)' : ''}</button>{/each}
  </div>
  <p class="muted">Choose any open phase. Later you can repeat it or move on, but not go back. A custom block fits anywhere.</p>
  <div class="about"><strong>{theme === 'custom' ? blockLabel({ theme, name }) : THEME_LABEL[theme]}</strong><BlockGuide {theme} /></div>
  {#if theme === 'custom'}
    <p class="muted">{PHASES.custom.how}</p>
    <label for="name">Name of the block</label><input id="name" maxlength="40" placeholder="Custom" bind:value={name} />
  {:else if !own}
    <p class="muted">{isOptional(theme, cycle.climbing) ? 'For bouldering, only if your goal is a long boulder (10+ hard moves) or a competition. ' : ''}{PHASES[theme].how}</p>
    <div class="slider">
      <label for="climbs">Climbing <strong>{climbs}× a week</strong></label>
      <input id="climbs" type="range" min={CLIMB_MIN} max={CLIMB_MAX} step="1" bind:value={climbs} oninput={() => fill('adjust')}
        aria-valuetext={`${climbs} climbing sessions a week`} />
      <div class="spread muted"><span>More exercises</span><span>More climbing</span></div>
    </div>
  {/if}
  <div class="row">
    <span><label for="weeks">Weeks</label><input id="weeks" type="number" min="1" max="12" bind:value={weeks} /></span>
    {#if fixedStart}
      <span style="flex:1"><span class="label">Start date</span>
        <span class="fixed">{fixedStart < dayOf(new Date()) ? `Started ${longDay(fixedStart)}` : dayWords(fixedStart).replace(/^./, (c) => c.toUpperCase())}<button class="icon info" aria-label="About the start date" onclick={() => { tap('info_start_date'); about?.showModal(); }}><Icon name="info-circle" size={18} /></button></span></span>
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes it too) -->
      <dialog bind:this={about} aria-label="Start date" onclick={(e) => { if (e.target === about) about?.close(); }}>
<div class="in">
        <div class="spread"><h1>Start date</h1><button class="icon" aria-label="Close" onclick={() => about?.close()}>✕</button></div>
        <p>Weeks are 7 days. This block starts the day after your deload week.{fixedStart < dayOf(new Date()) ? ' Week 1 has fewer days left.' : ''}</p>
        </div>
      </dialog>
    {/if}
  </div>
  {#if !fixedStart}
    <p class="label" id="start-label">Start</p>
    <div class="starts" role="group" aria-labelledby="start-label">
      {#if today !== monday}<button class:on={!otherDay && startDate === today} aria-pressed={!otherDay && startDate === today} onclick={() => { otherDay = false; startDate = today; }}>Today<span>{weekdayOf(today)}</span></button>{/if}
      <button class:on={!otherDay && startDate === monday} aria-pressed={!otherDay && startDate === monday} onclick={() => { otherDay = false; startDate = monday; }}>{today === monday ? 'Today' : 'Monday'}<span>{today === monday ? 'Monday' : longDay(monday).replace(/^\S+ /, '')}</span></button>
      <button class:on={otherDay} aria-pressed={otherDay} onclick={() => (otherDay = true)}>Other day<span>&nbsp;</span></button>
    </div>
    {#if otherDay}<input id="start" type="date" aria-label="Start date" bind:value={startDate} />{/if}
    {#if startDate}<p class="muted" data-testid="weekday">Every week and block starts on a {weekdayOf(startDate)}.</p>{/if}
  {/if}
  <p class="muted" data-testid="deload">{weeks > 0 ? `Week ${weeks + 1} is your deload week` : 'Then comes your deload week'}. {DELOAD_TEXT}</p>

  <h2 class="total">Exercises {#if exercises.length}<span class="time" use:fitLine={blockWeekTotal(exercises)}>{blockWeekTotal(exercises)}</span>{/if}</h2>
  {@render list()}
  {#if own && theme !== 'custom'}<div class="row"><button class="link" disabled={busy} onclick={useProtocol}>Use the protocol</button></div>{/if}
  {#if theme === 'custom' && !exercises.length && previous.length}
    <div class="row"><button class="link" onclick={() => start(previous)}>Copy my last block</button></div>
  {:else if !own}
    <div class="row">
      <button class="link" onclick={() => start([])}>Start from an empty block</button>
      {#if previous.length}<button class="link" onclick={() => start(previous)}>Copy my last block</button>{/if}
    </div>
  {/if}
  {#if error}<p class="error">{error}</p>{/if}
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={create}>Start block</button></div></div>
{/if}
{#if error && (week || !cycle)}<p class="error">{error}</p>{/if}
{/if}

<style>
  .label { display: block; font-size: 13px; color: var(--muted); margin: 12px 0 4px; }
  .starts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .starts button { display: grid; justify-items: center; gap: 2px; padding: 12px 4px; background: var(--card); box-shadow: var(--shadow); border-radius: 18px; font-size: 15px; }
  .starts button span { font-size: 13px; font-weight: 400; color: var(--muted); }
  .starts button.on { box-shadow: 0 0 0 2px var(--text); }
  .starts + input { margin-top: 10px; }
  .fixed { display: flex; align-items: center; gap: 4px; min-height: 44px; }
  dialog { border: 0; padding: 0; width: min(528px, calc(100vw - 24px)); border-radius: 22px; color: var(--text); background: var(--card); text-align: left; }
  dialog::backdrop { background: rgb(23 24 28 / 0.45); }
  dialog .in { padding: 14px 18px 24px; font-size: 15px; }
  dialog h1 { font-size: 20px; margin: 0; }
  dialog p { margin: 8px 0 0; }
  h2 .time { font-size: 14px; font-weight: 400; color: var(--muted); margin-left: 6px; }
  /* "Exercises" and the week's totals on one line: the totals shrink a little if needed. */
  h2.total { display: flex; align-items: baseline; white-space: nowrap; }
  h2.total .time { flex: 1; min-width: 0; overflow: hidden; }
  .with-icon { display: inline-flex; align-items: center; gap: 8px; }
  .about { display: flex; align-items: center; }
  .slider { margin: 14px 0; }
  .slider label { color: var(--text); font-size: 15px; }
  .slider input { padding: 0; background: none; border: 0; accent-color: var(--text); }
  .head { display: flex; align-items: center; }
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .short { font-size: 13px; overflow-wrap: anywhere; }
  .text { min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .pill { padding: 6px 12px; min-height: 38px; font-size: 13px; font-weight: 400; border-radius: 19px; }
  .pill.on { background: var(--text); color: #fff; }
  .adaptive { flex-wrap: nowrap; font-size: 14px; color: var(--muted); }
  .adaptive .word { font-weight: 500; color: var(--text); }
</style>
