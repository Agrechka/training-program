<script lang="ts">
  import { onMount } from 'svelte';
  import { CATALOG, type ExType, type Theme, type Values } from 'coach-core';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { createProgram, loadWeek, previousExercises, updateTarget, type NewExercise, type Week } from '../lib/data.svelte.ts';
  import { addFromCatalog, asBlockExercise, isSame, kindOf, myExercises, type LibraryExercise } from '../lib/library.ts';
  import { slug } from '../lib/slug.ts';
  import { fieldsFor, LABEL } from '../lib/values.ts';

  let week = $state<Week | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state('');

  // New block
  let name = $state('');
  let theme = $state<Theme>('strength');
  let goal = $state('');
  let weeks = $state(5);
  let startDate = $state(new Date().toISOString().slice(0, 10));
  let exercises = $state<NewExercise[]>([]);
  let library = $state<LibraryExercise[]>([]);

  // Editing the current week: one target per exercise (applies to all its sessions)
  let edits = $state<Record<string, Values>>({});

  const STARTER: NewExercise[] = [
    { name: 'Max hangs', movement_key: 'max-hang', type: 'HANG', grip: 'half_crimp', coach_enabled: true, sessions_per_week: 2, target: { sets: 5, seconds: 10, added_kg: 10, edge_mm: 20 } },
    { name: 'Weighted pull-ups', movement_key: 'weighted-pullup', type: 'REPS', coach_enabled: true, sessions_per_week: 1, target: { sets: 3, reps: 3, added_kg: 18 } },
    { name: 'Bouldering', movement_key: 'bouldering', type: 'SESSION', discipline: 'bouldering', coach_enabled: true, sessions_per_week: 2, target: {} },
    { name: 'Rope climbing', movement_key: 'rope', type: 'SESSION', discipline: 'rope', coach_enabled: true, sessions_per_week: 1, target: {} },
    { name: 'Running', movement_key: 'running', type: 'TIMED', coach_enabled: false, sessions_per_week: 2, target: { minutes: 30 } },
    { name: 'Stretching', movement_key: 'stretching', type: 'TIMED', coach_enabled: true, sessions_per_week: 3, target: { minutes: 15 } },
  ];

  onMount(async () => {
    try {
      week = await loadWeek();
      if (week) {
        for (const ex of week.exercises) {
          const it = week.items.find((i) => i.exercise_id === ex.id);
          if (it) edits[ex.id] = { ...it.target };
        }
      } else {
        const [prev, lib] = await Promise.all([previousExercises(), myExercises()]);
        library = lib;
        exercises = prev.length ? prev : structuredClone(STARTER);
      }
    } catch (e) {
      error = (e as Error).message;
    }
    loaded = true;
  });

  /** A typed name that matches one of my exercises (or a starter) is that exercise, not a new one. */
  function keyFor(ex: NewExercise): string {
    const same = [...library, ...STARTER].find((e) => e.type === ex.type && slug(e.name) === slug(ex.name));
    return same?.movement_key ?? slug(ex.name);
  }

  function addExercise() {
    exercises.push({ name: '', movement_key: '', type: 'REPS', coach_enabled: true, sessions_per_week: 1, target: { sets: 3, reps: 5, added_kg: 0 } });
  }

  async function addFromLibrary(select: HTMLSelectElement) {
    const value = select.value;
    select.value = '';
    error = '';
    busy = true;
    try {
      const preset = CATALOG[Number(value.replace('catalog:', ''))];
      const e = value.startsWith('catalog:') ? await addFromCatalog(preset) : library.find((x) => x.id === value);
      if (!e) return;
      if (!library.some((x) => x.id === e.id)) library.push(e);
      exercises.push(await asBlockExercise($state.snapshot(e), defaultTarget(e.type)));
    } catch (err) {
      error = (err as Error).message;
    } finally {
      busy = false;
    }
  }

  function setType(ex: NewExercise, t: ExType) {
    ex.type = t;
    ex.discipline = t === 'SESSION' ? 'bouldering' : null;
    ex.grip = t === 'HANG' ? 'half_crimp' : null;
    ex.target = defaultTarget(t);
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

  const num = (v: string) => (v === '' ? null : Number(v));

  async function create() {
    error = '';
    if (!goal.trim()) return void (error = 'Set a goal for the block.');
    if (exercises.some((e) => !e.name.trim())) return void (error = 'Every exercise needs a name.');
    busy = true;
    try {
      await createProgram({
        name: name.trim() || `${theme[0].toUpperCase()}${theme.slice(1)} block`,
        theme, goal: goal.trim(), weeks, start_date: startDate,
        exercises: $state.snapshot(exercises).map((e) => ({ ...e, movement_key: e.movement_key || keyFor(e) })),
      });
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  async function saveWeek() {
    if (!week) return;
    busy = true;
    error = '';
    try {
      for (const ex of week.exercises) {
        const ids = week.items.filter((i) => i.exercise_id === ex.id).map((i) => i.id);
        const before = week.items.find((i) => i.exercise_id === ex.id)?.target;
        if (JSON.stringify(before) !== JSON.stringify(edits[ex.id])) await updateTarget(ids, $state.snapshot(edits[ex.id]));
      }
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
</script>

<button class="link" onclick={() => (location.hash = '/')}>‹ Back</button>
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if week}
  <h1>Edit week {week.weekNo}</h1>
  <p class="muted">This week only.</p>
  {#each week.exercises as ex (ex.id)}
    {#if edits[ex.id] && ex.type !== 'SESSION'}
      <div class="card">
        <strong>{ex.name}</strong>
        <div class="row">
          {#each fieldsFor(ex.type, edits[ex.id]) as f}
            <span>
              <label for={`w-${ex.id}-${f}`}>{LABEL[f]}</label>
              <input id={`w-${ex.id}-${f}`} type="number" inputmode="decimal" min="0" step={f === 'added_kg' || f === 'edge_mm' ? 0.5 : 1}
                value={edits[ex.id][f] ?? ''} oninput={(e) => (edits[ex.id][f] = num((e.currentTarget as HTMLInputElement).value))} />
            </span>
          {/each}
        </div>
      </div>
    {/if}
  {/each}
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={saveWeek}>Save this week</button></div></div>
{:else}
  <h1>New block</h1>
  <label for="theme">Theme</label>
  <select id="theme" bind:value={theme}>
    <option value="general">General fitness</option>
    <option value="strength">Strength</option>
    <option value="power">Power</option>
    <option value="power_endurance">Power endurance</option>
    <option value="performance">Performance</option>
  </select>
  <label for="goal">Goal of the block</label>
  <textarea id="goal" rows="2" bind:value={goal} placeholder="e.g. Send my 7C project"></textarea>
  <div class="row">
    <span style="flex:1"><label for="name">Name (optional)</label><input id="name" bind:value={name} placeholder="Strength – winter" /></span>
    <span><label for="weeks">Weeks</label><input id="weeks" type="number" min="1" max="12" bind:value={weeks} /></span>
  </div>
  <label for="start">Start date</label>
  <input id="start" type="date" bind:value={startDate} />

  <h2>Exercises</h2>
  {#each exercises as ex, i}
    <div class="card">
      <div class="row">
        <ExerciseIcon of={library.find((l) => ex.movement_key && isSame(l, { ...ex, grip: ex.grip ?? null })) ?? ex} size={44} />
        <input style="flex:1;width:0" placeholder="Exercise name" bind:value={ex.name} aria-label="Exercise name" />
        <button class="link" onclick={() => exercises.splice(i, 1)} aria-label="Remove">✕</button>
      </div>
      <div class="row">
        <select value={ex.type} onchange={(e) => setType(ex, (e.currentTarget as HTMLSelectElement).value as ExType)} aria-label="Type">
          <option value="HANG">Hang</option>
          <option value="REPS">Reps</option>
          <option value="TIMED">Time</option>
          <option value="SESSION">Climbing session</option>
        </select>
        {#if ex.type === 'SESSION'}
          <select bind:value={ex.discipline} aria-label="Discipline">
            <option value="bouldering">Bouldering</option>
            <option value="rope">Rope</option>
          </select>
        {/if}
        {#if ex.type === 'HANG'}
          <select bind:value={ex.grip} aria-label="Grip">
            <option value="half_crimp">Half crimp</option>
            <option value="open_hand">Open hand</option>
            <option value="full_crimp">Full crimp</option>
            <option value="pinch">Pinch</option>
            <option value="other">Other</option>
          </select>
          <button class="link" onclick={() => toggleRepeaters(ex)}>{ex.target.on_s != null ? 'Max hangs' : 'Repeaters'}</button>
        {/if}
      </div>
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
      <label class="row"><input type="checkbox" style="width:auto" bind:checked={ex.coach_enabled} /> Auto-progress</label>
    </div>
  {/each}
  <div class="row">
    <button onclick={addExercise}>+ New</button>
    <select style="flex:1" disabled={busy} onchange={(e) => addFromLibrary(e.currentTarget)} aria-label="Choose an exercise">
      <option value="">Choose…</option>
      {#if library.length}
        <optgroup label="My exercises">
          {#each library as e (e.id)}<option value={e.id}>{e.name} ({kindOf(e)})</option>{/each}
        </optgroup>
      {/if}
      <optgroup label="Recommended">
        {#each CATALOG as e, i}{#if !library.some((l) => isSame(l, e))}<option value={`catalog:${i}`}>{e.name}</option>{/if}{/each}
      </optgroup>
    </select>
  </div>
  {#if error}<p class="error">{error}</p>{/if}
  <div class="bottom"><div><button class="primary" disabled={busy} onclick={create}>Start block</button></div></div>
{/if}
{#if error && week}<p class="error">{error}</p>{/if}
