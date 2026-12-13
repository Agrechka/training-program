<script lang="ts">
  import { onMount } from 'svelte';
  import type { WeekStats } from 'coach-core';
  import { loadWeek, openReview, saveDraftEdits, startNextWeek, finishBlock, type ProposalRow, type Week } from '../lib/data.svelte.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { fieldsFor, formatTarget, LABEL } from '../lib/values.ts';

  let week = $state<Week | null>(null);
  let reviewId = $state('');
  let stats = $state<WeekStats | null>(null);
  let rows = $state<ProposalRow[]>([]);
  let isLast = $state(false);
  let busy = $state(false);
  let error = $state('');
  let saveTimer: ReturnType<typeof setTimeout> | undefined;

  onMount(async () => {
    try {
      week = await loadWeek();
      if (!week) return void (location.hash = '/');
      const r = await openReview(week);
      reviewId = r.review.id;
      stats = r.stats;
      rows = r.rows;
      isLast = r.isLast;
    } catch (e) {
      error = (e as Error).message ?? 'Could not open the review.';
    }
  });

  function edit(row: ProposalRow, f: string, v: string) {
    (row.target as Record<string, number | null>)[f] = v === '' ? null : Number(v);
    row.reason = 'edited by you';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void saveDraftEdits(reviewId, $state.snapshot(rows)), 600);
  }

  async function start() {
    busy = true;
    error = '';
    try {
      await startNextWeek(reviewId, $state.snapshot(rows));
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  async function finish() {
    if (!week) return;
    busy = true;
    error = '';
    try {
      await saveDraftEdits(reviewId, $state.snapshot(rows));
      await finishBlock(week.program.id);
      location.hash = '/editor?next=1';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  const exerciseOf = (id: string) => week?.exercises.find((e) => e.id === id);
  const changed = (r: ProposalRow) => JSON.stringify(r.target) !== JSON.stringify(r.baseline.target);
</script>

<button class="link" onclick={() => (location.hash = '/')}>‹ Back to the week</button>
{#if error}<p class="error">{error}</p>{/if}

{#if week && stats}
  <h1>{isLast ? 'Block review' : `Week ${week.weekNo} review`}</h1>
  <p><strong>Goal of the cycle:</strong> {week.program.goal}</p>

  <div class="card">
    <div class="spread"><span>Completed</span><strong>{stats.completed} / {stats.planned}</strong></div>
    {#each stats.perExercise as e}
      <div class="spread muted">
        <span>{e.name}{e.sessions > 1 ? ` (${e.done}/${e.sessions})` : ''}</span>
        <span>{e.avgRpe != null ? `RPE ${e.avgRpe}` : e.done ? '' : 'not done'}</span>
      </div>
    {/each}
  </div>

  {#if stats.notes.length}
    <h2>Notes and session comments</h2>
    {#each stats.notes as n}
      <p class="muted"><strong>{n.name}:</strong> {n.note}</p>
    {/each}
  {/if}

  {#if isLast}
    <h2>Block finished</h2>
    <p class="muted">{week.program.theme === 'performance' ? 'Did you reach your goal? ' : ''}Next: a rest week. These targets will prefill your next block.</p>
  {:else}
    <h2>Next week</h2>
  {/if}

  {#each rows as row (row.exercise_id)}
    <div class="card">
      <div class="row" style="flex-wrap:nowrap;gap:12px">
        <ExerciseIcon of={{ ...row, ...exerciseOf(row.exercise_id), ...exerciseOf(row.exercise_id)?.library }} />
        <div style="min-width:0"><strong>{row.name}</strong><div class="muted">this week: {formatTarget(row.type, row.current)}</div></div>
      </div>
      {#if !isLast}
        <div class="row">
          {#each fieldsFor(row.type, row.target) as f}
            <span>
              <label for={`${row.exercise_id}-${f}`}>{LABEL[f]}</label>
              <input id={`${row.exercise_id}-${f}`} type="number" inputmode="decimal" min="0"
                step={f === 'added_kg' || f === 'edge_mm' ? 0.5 : 1}
                value={row.target[f] ?? ''} oninput={(e) => edit(row, f, (e.currentTarget as HTMLInputElement).value)} />
            </span>
          {/each}
        </div>
      {:else}
        <div>{formatTarget(row.type, row.target)}</div>
      {/if}
      <div class="muted">{row.reason}</div>
      {#if changed(row)}<div class="muted">rules: {formatTarget(row.type, row.baseline.target)} ({row.baseline.reason})</div>{/if}
    </div>
  {/each}

  <div class="bottom"><div>
    {#if isLast}
      <button class="primary" disabled={busy} onclick={finish}>Finish block</button>
    {:else}
      <button class="primary" disabled={busy} onclick={start}>Start week {week.weekNo + 1}</button>
    {/if}
  </div></div>
{:else if !error}
  <p class="muted">Preparing the review…</p>
{/if}
