<script lang="ts">
  import { onMount, tick } from 'svelte';
  import {
    buildProtocol, CATALOG, CLIMB_DEFAULT, CLIMB_MAX, CLIMB_MIN, CLIMBING_LABEL, isOptional, nextPhase, PHASE_ORDER, PHASES, THEME_LABEL,
    type Climbing, type ExType, type Theme, type Values,
  } from 'coach-core';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { createProgram, finishBlock, lastBlock, loadWeek, previousExercises, saveWeekExercises, updateGoal, type NewExercise, type Week } from '../lib/data.svelte.ts';
  import { addFromCatalog, asBlockExercise, copyExercise, entryFor, isSame, myExercises, protocolExercises, shortOf, type LibraryExercise } from '../lib/library.ts';
  import ExerciseForm from './ExerciseForm.svelte';
  import ExercisePicker, { type Pick } from './ExercisePicker.svelte';
  import Icon from './Icon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import { fieldsFor, formatTarget, LABEL } from '../lib/values.ts';

  let week = $state<Week | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state('');

  // New block
  let name = $state('');
  let theme = $state<Theme>('general');
  let goal = $state('');
  let weeks = $state(4);
  let startDate = $state(new Date().toISOString().slice(0, 10));
  let exercises = $state<NewExercise[]>([]);
  let library = $state<LibraryExercise[]>([]);
  // First question; 'own' is a block without a protocol.
  let climbing = $state<Climbing | 'own' | null>(null);
  let previous = $state<NewExercise[]>([]);
  let climbs = $state(CLIMB_DEFAULT); // climbing sessions a week
  // Exercises the protocol put there: it may replace them. What I added myself stays.
  let drawn: string[] = [];
  let extras = $state<string[]>([]); // those drawn at random
  // Within one phase: what I removed doesn't come back, and typed weights are remembered.
  let filled = '';
  let removed = new Set<string>();
  const typed = new Map<string, Values>();
  let confirming = $state(false);
  let opened = $state<NewExercise | null>(null);
  let picking = $state(false);
  // The exercise form, open in place: for an exercise of the block, or (no ex) a new one.
  let form = $state<{ id: string; name: string; ex: NewExercise | null } | null>(null);
  let last: Awaited<ReturnType<typeof lastBlock>> = null;

  onMount(async () => {
    try {
      week = await loadWeek();
      if (week) {
        goal = week.program.goal;
        library = await myExercises();
        exercises = week.exercises.map((e) => ({
          id: e.id, name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, grip: e.grip,
          coach_enabled: e.coach_enabled, sessions_per_week: e.sessions_per_week,
          target: { ...week!.items.find((i) => i.exercise_id === e.id)!.target },
        }));
      } else {
        const [prev, lib, before] = await Promise.all([previousExercises(), myExercises(), lastBlock()]);
        last = before;
        library = lib;
        previous = prev;
        if (last) theme = nextPhase(last.theme, last.climbing);
        // One goal for the whole cycle: a new one only after Performance.
        if (last && last.theme !== 'performance') goal = last.goal;
        // Same climbing volume as the last block.
        const n = prev.filter((e) => e.type === 'SESSION').reduce((sum, e) => sum + e.sessions_per_week, 0);
        if (last?.climbing && n) climbs = Math.min(CLIMB_MAX, Math.max(CLIMB_MIN, n));
        // After a protocol block, go straight to the next phase.
        if (last?.climbing) await choose(last.climbing);
      }
    } catch (e) {
      error = (e as Error).message;
    }
    loaded = true;
  });

  const idOf = (e: { movement_key: string; type: string; grip?: string | null }) => [e.movement_key, e.type, e.grip ?? ''].join('|');
  const catalogOf = (e: NewExercise) => CATALOG.find((c) => idOf(c) === idOf(e));

  /** My own description and image if I have any, else the recommended ones. */
  function infoOf(ex: NewExercise) {
    const e = { ...ex, grip: ex.grip ?? null };
    const own = ex.movement_key ? library.find((l) => isSame(l, e)) : undefined;
    const description = own?.description ?? catalogOf(ex)?.description ?? null;
    return { description, image_path: own?.image_path ?? null, short: shortOf({ ...e, description }) };
  }

  let phasePicked = false;
  async function choose(c: Climbing) {
    climbing = c;
    if (last && !phasePicked) theme = nextPhase(last.theme, c);
    await fill('new');
  }
  function own(list: NewExercise[]) {
    climbing = 'own';
    exercises = list;
  }

  let run = 0;
  /**
   * Fills in the protocol. 'new': another phase or style; 'shuffle': other extras;
   * 'adjust': only the number of climbing sessions changed, so everything that can stays.
   */
  async function fill(why: 'new' | 'shuffle' | 'adjust') {
    if (!climbing || climbing === 'own') return;
    const n = ++run;
    busy = true;
    error = '';
    weeks = why === 'new' ? PHASES[theme].weeks : weeks;
    const phase = `${theme}|${climbing}`;
    if (phase !== filled) removed = new Set();
    const same = phase === filled;
    const here = $state.snapshot(exercises) as NewExercise[];
    for (const e of here) typed.set(idOf(e), e.target);
    const ids = (list: NewExercise[]) => list.flatMap((e) => catalogOf(e)?.id ?? []);
    const plan = buildProtocol(theme, climbing, {
      sessions: climbs,
      keep: why === 'adjust' ? ids(here) : [],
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
      const added = here.filter((e) => !drawn.includes(idOf(e)) && !next.some((x) => idOf(x) === idOf(e)));
      drawn = next.map(idOf);
      extras = plan.filter((p) => p.extra).map((p) => idOf(p.exercise));
      exercises = [...next, ...added];
      filled = phase;
    } catch (e) {
      if (n === run) error = (e as Error).message;
    }
    if (n === run) busy = false;
  }

  async function endBlock() {
    if (!week) return;
    busy = true;
    error = '';
    try {
      await finishBlock(week.program.id);
      location.reload(); // the same screen, now for the next block
    } catch (e) {
      error = (e as Error).message;
      busy = false;
    }
  }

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
    if (!there) exercises.push(ex);
    opened = there ?? exercises[exercises.length - 1];
    picking = false;
    void show(opened);
  }
  async function show(ex: NewExercise | null) {
    await tick();
    const i = ex ? exercises.indexOf(ex) : -1;
    if (i >= 0) document.querySelector(`[data-ex="${i}"]`)?.scrollIntoView({ block: 'center' });
  }
  const pick = (p: Pick) => attempt(async () => {
    // A recommended exercise joins my exercises when the block is saved.
    if (p.from === 'catalog') return add((await protocolExercises([{ exercise: p.e, sessions_per_week: 1, target: p.e.target }], []))[0]);
    const mine = p.from === 'climber' ? await copyExercise($state.snapshot(p.e) as typeof p.e) : p.e;
    if (p.from === 'climber') library.push(mine);
    add(await asBlockExercise($state.snapshot(mine) as LibraryExercise, defaultTarget(mine.type)));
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
    if (ex) ex.name = e.name;
    const added = ex ? null : await asBlockExercise(e, defaultTarget(e.type));
    form = null;
    if (added) add(added);
    else void show(ex);
  });
  function closeForm() {
    const ex = form?.ex ?? null;
    form = null;
    void show(ex);
  }

  function defaultTarget(t: ExType): Values {
    return t === 'HANG' ? { sets: 5, seconds: 10, added_kg: 0, edge_mm: 20 } : t === 'REPS' ? { sets: 3, reps: 5, added_kg: 0 } : t === 'TIMED' ? { minutes: 20 } : {};
  }

  function toggleRepeaters(ex: NewExercise) {
    const t = ex.target;
    ex.target = t.on_s != null
      ? { sets: t.sets, seconds: 10, added_kg: t.added_kg, edge_mm: t.edge_mm }
      : { sets: t.sets, on_s: 7, off_s: 3, reps_per_set: 6, added_kg: t.added_kg, edge_mm: t.edge_mm };
  }

  const STYLE = {
    bouldering: { icon: 'bouldering', color: 'red' },
    sport: { icon: 'rope-climbing', color: 'blue' },
    both: { icon: 'mountain', color: 'yellow' },
  } as const;

  const num = (v: string) => (v === '' ? null : Number(v));

  function valid(): boolean {
    if (!goal.trim()) error = 'Set the goal of your cycle.';
    else if (exercises.some((e) => !(e.sessions_per_week >= 1 && e.sessions_per_week <= 7))) error = 'Times a week must be 1 to 7.';
    else if (!exercises.length) error = 'Add at least one exercise.';
    else return true;
    return false;
  }
  /** Recommended exercises first join my exercises, with their description and icon. */
  async function prepared(): Promise<NewExercise[]> {
    const rows = $state.snapshot(exercises) as NewExercise[];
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
    if (logged(ex.id).length && removing !== ex) return void (removing = ex);
    exercises.splice(exercises.indexOf(ex), 1);
    if (drawn.includes(idOf(ex))) removed.add(idOf(ex));
    removing = null;
  }

  async function create() {
    error = '';
    if (!valid()) return;
    busy = true;
    try {
      const rows = await prepared();
      await createProgram({
        name: name.trim() || `${THEME_LABEL[theme]} block`,
        theme, goal: goal.trim(), weeks, start_date: startDate,
        exercises: rows,
      }, climbing === 'own' ? null : climbing);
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
        if (goal.trim() !== week.program.goal) await updateGoal(week.program.id, goal.trim());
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
        <button class="body" aria-expanded={opened === ex} onclick={() => (opened = opened === ex ? null : ex)}>
          <ExerciseIcon of={library.find((l) => ex.movement_key && isSame(l, { ...ex, grip: ex.grip ?? null }) && l.icon) ?? catalogOf(ex) ?? ex} />
          <span class="text"><strong>{ex.name || 'New exercise'}</strong>
            <span class="muted">{[formatTarget(ex.type, ex.target), `${ex.sessions_per_week}× a week`, !week && extras.includes(idOf(ex)) ? 'extra' : ''].filter(Boolean).join(' · ')}</span>
            {#if opened !== ex && info.short}<span class="short">{info.short}</span>{/if}</span>
        </button>
        <button class="icon" onclick={() => remove(ex)} aria-label={`Remove ${ex.name}`}>✕</button>
      </div>
      {#if removing === ex}
        <p>Already logged this week. Remove it with this week’s log?</p>
        <div class="row">
          <button onclick={() => remove(ex)}>Remove</button>
          <button class="link" onclick={() => (removing = null)}>Keep</button>
        </div>
      {/if}
      {#if opened === ex}
      <ExerciseInfo name={ex.name} description={info.description} image_path={info.image_path} />
      <div class="row">
        {#each fieldsFor(ex.type, ex.target) as f}
          <span>
            <label for={`n-${i}-${f}`}>{LABEL[f]}</label>
            <input id={`n-${i}-${f}`} type="number" inputmode="decimal" min="0" step={f === 'added_kg' || f === 'edge_mm' ? 0.5 : 1}
              value={ex.target[f] ?? ''} oninput={(e) => (ex.target[f] = num((e.currentTarget as HTMLInputElement).value))} />
          </span>
        {/each}
        <span>
          <label for={`n-${i}-spw`}>per week</label>
          <input id={`n-${i}-spw`} type="number" min="1" max="7" bind:value={ex.sessions_per_week} />
        </span>
      </div>
      <label class="row"><input type="checkbox" style="width:auto" bind:checked={ex.coach_enabled} /> Suggest next week’s target</label>
      <div class="row">
        <button disabled={busy} onclick={() => edit(ex)} aria-label={`Edit ${ex.name}`}><span class="with-icon"><Icon name="pencil" size={18} /> Name, icon, description</span></button>
        {#if !ex.id && ex.type === 'HANG'}<button class="link" onclick={() => toggleRepeaters(ex)}>{ex.target.on_s != null ? 'One hang per set' : 'Several hangs per set'}</button>{/if}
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

{#snippet goalField()}
  <label for="goal">Goal of the cycle</label>
  <textarea id="goal" rows="2" bind:value={goal} placeholder="e.g. Send my 7C project" aria-describedby="goal-hint"></textarea>
  <p class="muted" id="goal-hint">What you want to do in the Performance phase. It stays the same for every block until then.</p>
{/snippet}

{#if form}
  {#key form}<ExerciseForm id={form.id} name={form.name} onsaved={saved} oncancel={closeForm} />{/key}
{:else}
<button class="link" onclick={() => (location.hash = '/')}>‹ Back</button>
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if week}
  <h1>Edit week {week.weekNo}</h1>
  <p class="muted">From this week on. Past weeks don’t change.</p>
  {@render goalField()}
  <h2>Exercises</h2>
  {@render list()}
  {#if confirming}
    <div class="card">
      <p>End this block now? Your logs stay.</p>
      <div class="row">
        <button disabled={busy} onclick={endBlock}>End block</button>
        <button class="link" onclick={() => (confirming = false)}>Cancel</button>
      </div>
    </div>
  {:else}
    <button class="link" onclick={() => (confirming = true)}>End this block and start a new one</button>
  {/if}
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={saveWeek}>Save this week</button></div></div>
{:else}
  <h1>New block</h1>
  {#if !climbing}
    <p class="muted">What are you training for?</p>
    {#each Object.entries(CLIMBING_LABEL) as [c, label]}
      <button class="pick" disabled={busy} onclick={() => choose(c as Climbing)}>
        <ExerciseIcon of={STYLE[c as Climbing]} size={56} /><strong>{label}</strong>
      </button>
    {/each}
    {#if previous.length}<button class="link" onclick={() => own(previous)}>Copy my last block</button>{/if}
    <button class="link" onclick={() => own([])}>Empty block</button>
  {:else}
  <div class="row" role="group" aria-label="Phase" style="gap:6px">
    {#each PHASE_ORDER as t}<button class="pill" class:on={theme === t} aria-pressed={theme === t} disabled={busy} onclick={() => { theme = t; phasePicked = true; void fill('new'); }}>{THEME_LABEL[t]}{isOptional(t, climbing) ? ' (optional)' : ''}</button>{/each}
  </div>
  {#if climbing !== 'own'}
    <p class="muted">{isOptional(theme, climbing) ? 'For bouldering, only if your goal is a long boulder (10+ hard moves) or a competition. ' : ''}{PHASES[theme].how}</p>
    <div class="slider">
      <label for="climbs">Climbing <strong>{climbs}× a week</strong></label>
      <input id="climbs" type="range" min={CLIMB_MIN} max={CLIMB_MAX} step="1" bind:value={climbs} oninput={() => fill('adjust')}
        aria-valuetext={`${climbs} climbing sessions a week`} />
      <div class="spread muted"><span>More exercises</span><span>More climbing</span></div>
    </div>
  {/if}
  {@render goalField()}
  <div class="row">
    <span style="flex:1"><label for="name">Name (optional)</label><input id="name" bind:value={name} placeholder="Strength – winter" /></span>
    <span><label for="weeks">Weeks</label><input id="weeks" type="number" min="1" max="12" bind:value={weeks} /></span>
  </div>
  <label for="start">Start date</label>
  <input id="start" type="date" bind:value={startDate} />

  <div class="spread">
    <h2>Exercises</h2>
    {#if climbing !== 'own'}
      <span><button class="link" onclick={() => (climbing = null)}>{CLIMBING_LABEL[climbing]}</button>
      <button disabled={busy} onclick={() => fill('shuffle')}>Swap extras</button></span>
    {/if}
  </div>
  {@render list()}
  {#if error}<p class="error">{error}</p>{/if}
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={create}>Start block</button></div></div>
  {/if}
{/if}
{#if error && week}<p class="error">{error}</p>{/if}
{/if}

<style>
  .with-icon { display: inline-flex; align-items: center; gap: 8px; }
  .slider { margin: 14px 0; }
  .slider label { color: var(--text); font-size: 15px; }
  .slider input { padding: 0; background: none; border: 0; accent-color: var(--text); }
  .head { display: flex; align-items: center; }
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .short { font-size: 13px; overflow-wrap: anywhere; }
  .text { min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .pick { display: flex; align-items: center; gap: 16px; width: 100%; padding: 14px; margin: 12px 0; background: var(--card); box-shadow: var(--shadow); border-radius: 18px; font-size: 17px; }
  .pill { padding: 6px 12px; min-height: 38px; font-size: 13px; font-weight: 400; border-radius: 19px; }
  .pill.on { background: var(--text); color: #fff; }
</style>
