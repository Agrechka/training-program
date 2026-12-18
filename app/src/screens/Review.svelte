<script lang="ts">
  import { onMount } from 'svelte';
  import { canSplit, DELOAD_TEXT, isDeload, tidy, type WeekStats } from 'coach-core';
  import { startDeload } from '../lib/deload.ts';
  import { dayOf } from '../lib/dates.ts';
  import { stateOf } from '../lib/pace.ts';
  import { loadWeek, openReview, saveDraftEdits, startNextWeek, tracksOfItem, type ProposalRow, type Week } from '../lib/data.svelte.ts';
  import { isRecommended } from '../lib/library.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import SetFields from './SetFields.svelte';
  import { formatTarget, performed } from '../lib/values.ts';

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
      // A deload week has nothing to review.
      // Nor a week whose day 1 hasn't come (decision 2026-12-18-weeks-of-seven-days).
      // Nor one finished before its 7 days are over with something not logged (owner, 2026-12-18).
      const early = week?.started && stateOf(week.started) !== 'late' && week.items.some((i) => !week!.logs[i.id]);
      if (!week || (week.started && week.started > dayOf(new Date())) || early || isDeload(week.weekNo, week.program.weeks)) return void (location.hash = '/');
      const r = await openReview(week);
      reviewId = r.review.id;
      stats = r.stats;
      rows = r.rows;
      isLast = r.isLast;
    } catch (e) {
      error = (e as Error).message ?? 'Could not open the review.';
    }
  });

  function edit(row: ProposalRow) {
    row.reason = 'edited by you';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => void saveDraftEdits(reviewId, $state.snapshot(rows)), 600);
  }

  async function start() {
    busy = true;
    error = '';
    try {
      await startNextWeek(reviewId, ($state.snapshot(rows) as ProposalRow[]).map((r) => ({ ...r, target: tidy(r.target, ticks(r)) })));
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  async function deload() {
    if (!week) return;
    busy = true;
    error = '';
    try {
      await startDeload(week.program.id);
      location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }

  const exerciseOf = (id: string) => week?.exercises.find((e) => e.id === id);
  const ticks = (r: ProposalRow) => tracksOfItem(exerciseOf(r.exercise_id)!, r.target);
  const changed = (r: ProposalRow) => formatTarget(r.type, r.target) !== formatTarget(r.type, r.baseline.target);
  /** The latest session I did of it this week, when it wasn't exactly the plan. */
  function did(r: ProposalRow): string {
    const done = week!.items.filter((i) => i.exercise_id === r.exercise_id && week!.logs[i.id]?.done)
      .sort((a, b) => Date.parse(week!.logs[b.id].logged_at) - Date.parse(week!.logs[a.id].logged_at))[0];
    const text = done ? formatTarget(done.type, performed(done.target, week!.logs[done.id].actual)) : '';
    return text === formatTarget(r.type, r.current) ? '' : text;
  }
</script>

<button class="link" onclick={() => (location.hash = '/')}>‹ Back to the week</button>
{#if error}<p class="error">{error}</p>{/if}

{#if week && stats}
  <h1>{isLast ? 'Block review' : `Week ${week.weekNo} review`}</h1>
  <p><strong>Goal:</strong> {week.program.cycle.goal}</p>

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
    <h2>Next: your deload week</h2>
    <p>{DELOAD_TEXT}</p>
    <p class="muted">{week.program.theme === 'performance' ? 'Did you reach your goal? ' : ''}Your weights are kept for your next block.</p>
  {:else}
  <h2>Next week</h2>

  {#each rows as row (row.exercise_id)}
    <div class="card">
      <div class="row" style="flex-wrap:nowrap;gap:12px">
        <ExerciseIcon of={{ ...row, ...exerciseOf(row.exercise_id), ...exerciseOf(row.exercise_id)?.library }} />
        <div style="min-width:0"><strong>{row.name}</strong><div class="muted">this week: {formatTarget(row.type, row.current)}</div>{#if did(row)}<div class="muted">you did: {did(row)}</div>{/if}</div>
      </div>
      <SetFields id={row.exercise_id} bind:value={row.target} tracks={ticks(row)} split={canSplit(exerciseOf(row.exercise_id)!, ticks(row))} own={!isRecommended(exerciseOf(row.exercise_id)!)} onedit={() => edit(row)} />
      <div class="muted">{row.reason}</div>
      {#if changed(row)}<div class="muted">rules: {formatTarget(row.type, row.baseline.target)} ({row.baseline.reason})</div>{/if}
    </div>
  {/each}
  {/if}

  <div class="bottom"><div>
    {#if isLast}
      <button class="primary" disabled={busy} onclick={deload}>Start deload week</button>
    {:else}
      <button class="primary" disabled={busy} onclick={start}>Start week {week.weekNo + 1}</button>
    {/if}
  </div></div>
{:else if !error}
  <p class="muted">Preparing the review…</p>
{/if}
