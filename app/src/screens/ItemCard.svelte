<script lang="ts">
  import type { Values } from 'coach-core';
  import { saveLog, clearLog, type Week, type Item, type Exercise } from '../lib/data.svelte.ts';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import { fieldsFor, formatTarget, LABEL } from '../lib/values.ts';

  let { week, item, exercise, lastNote }: { week: Week; item: Item; exercise: Exercise; lastNote?: string } = $props();

  const log = $derived(week.logs[item.id]);
  let open = $state(false);
  let actual = $state<Values>({});
  let rpe = $state<number | null>(null);
  let note = $state('');
  let flexibility = $state<number | null>(null);

  function expand() {
    open = !open;
    if (open) {
      actual = { ...item.target, ...(log?.actual ?? {}) };
      rpe = log?.rpe ?? null;
      note = log?.note ?? '';
      flexibility = log?.flexibility ?? null;
    }
  }

  // One tap: done, with the targets as actuals.
  function tap(r: number) {
    void saveLog(week, { week_item_id: item.id, done: true, rpe: r, actual: { ...item.target }, note: log?.note ?? null, flexibility: log?.flexibility ?? null });
  }

  function save() {
    if (rpe == null) return;
    void saveLog(week, { week_item_id: item.id, done: true, rpe, actual: { ...actual }, note: note.trim() || null, flexibility });
    open = false;
  }
  function skip() {
    void saveLog(week, { week_item_id: item.id, done: false, rpe: null, actual: {}, note: note.trim() || null, flexibility: null });
    open = false;
  }
  function clear() {
    void clearLog(week, item.id);
    open = false;
  }

  const isSession = $derived(exercise.type === 'SESSION');
  const fields = $derived(fieldsFor(exercise.type, item.target));
</script>

<div class="card" class:logged={log?.done} class:skipped={log && !log.done}>
  <button class="body" onclick={expand} aria-expanded={open}>
    <div class="spread">
      <strong>{exercise.name}</strong>
      <span class="row">
        {#if exercise.sessions_per_week > 1}<span class="tag">{item.session_no}/{exercise.sessions_per_week}</span>{/if}
        <span class="tag">{exercise.type}</span>
        {#if log?.pending}<span class="tag" title="Waiting to sync">⏳</span>{/if}
      </span>
    </div>
    <div class="target">{formatTarget(exercise.type, item.target)}</div>
    <div class="muted">{exercise.coach_enabled ? item.reason ?? '' : 'coach off'}</div>
    {#if lastNote}<div class="muted note">last week: {lastNote}</div>{/if}
    {#if log && !log.done}<div class="muted">skipped</div>{/if}
    {#if log?.note && !open}<div class="muted note">“{log.note}”</div>{/if}
  </button>

  {#if !open}
    <div class="chips" role="group" aria-label="RPE">
      {#each Array.from({ length: 10 }, (_, i) => i + 1) as r}
        <button class="chip" class:on={log?.done && log.rpe === r} onclick={() => tap(r)} aria-label={`RPE ${r}`}>{r}</button>
      {/each}
    </div>
  {:else}
    <div class="edit">
      <ExerciseInfo name={exercise.name} {...exercise.library} />
      {#if exercise.library_id}
        <button class="link" onclick={() => (location.hash = `/exercise/${exercise.library_id}`)}>
          {exercise.library?.description || exercise.library?.image_path ? 'Edit description or image' : '+ Description or image'}
        </button>
      {/if}
      <div class="row">
        {#each fields as f}
          <span>
            <label for={`${item.id}-${f}`}>{LABEL[f]}</label>
            <input id={`${item.id}-${f}`} type="number" inputmode="decimal" step={f === 'added_kg' || f === 'edge_mm' ? 0.5 : 1} min="0"
              value={actual[f] ?? ''} oninput={(e) => { const v = (e.currentTarget as HTMLInputElement).value; actual[f] = v === '' ? null : Number(v); }} />
          </span>
        {/each}
      </div>
      <label for={`${item.id}-rpe`}>RPE</label>
      <div class="chips" id={`${item.id}-rpe`}>
        {#each Array.from({ length: 10 }, (_, i) => i + 1) as r}
          <button class="chip" class:on={rpe === r} onclick={() => (rpe = r)}>{r}</button>
        {/each}
      </div>
      {#if exercise.type === 'TIMED'}
        <label for={`${item.id}-flex`}>How flexible did you feel? (1 stiff – 5 loose)</label>
        <div class="chips five" id={`${item.id}-flex`}>
          {#each [1, 2, 3, 4, 5] as f}
            <button class="chip" class:on={flexibility === f} onclick={() => (flexibility = f)}>{f}</button>
          {/each}
        </div>
      {/if}
      <label for={`${item.id}-note`}>{isSession ? 'Session comment' : 'Note'}</label>
      <textarea id={`${item.id}-note`} rows={isSession ? 3 : 2} bind:value={note}
        placeholder={isSession ? 'Projected the 7C, fell at the last move twice' : 'Anything the coach should know'}></textarea>
      <div class="row" style="margin-top:10px">
        <button class="primary" disabled={rpe == null} onclick={save}>Save</button>
        <button onclick={skip}>Skipped</button>
        {#if log}<button class="link" onclick={clear}>Clear log</button>{/if}
        <button class="link" onclick={() => (open = false)}>Cancel</button>
      </div>
    </div>
  {/if}
</div>

<style>
  .body { all: unset; display: block; width: 100%; cursor: pointer; }
  .target { font-size: 20px; font-weight: 600; margin: 4px 0 2px; }
  .note { font-style: italic; }
  .chips { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; margin-top: 10px; }
  .chip { padding: 0; min-height: 36px; border-radius: 8px; font-size: 15px; }
  .chip.on { background: var(--accent); color: #1a1a1a; font-weight: 700; }
  .logged { outline: 1px solid color-mix(in srgb, var(--ok) 55%, transparent); }
  .skipped { opacity: 0.7; }
  .edit { margin-top: 8px; }
  .chips.five { grid-template-columns: repeat(5, 1fr); }
</style>
