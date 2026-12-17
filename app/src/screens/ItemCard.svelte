<script lang="ts">
  import type { Values } from 'coach-core';
  import { saveLog, clearLog, syncState, type Week, type Item, type Exercise } from '../lib/data.svelte.ts';
  import { dayOf, loggedAt } from '../lib/dates.ts';
  import { sessionPlace } from '../lib/order.ts';
  import { effort, fieldsFor, formatTarget, LABEL } from '../lib/values.ts';
  import { howTo, isRecommended } from '../lib/library.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Comments from './Comments.svelte';
  import Icon from './Icon.svelte';
  import type { Comment } from '../lib/social.ts';

  // comments and myId are missing while offline.
  let { week, item, exercise, lastNote, myId, comments = $bindable() }: {
    week: Week; item: Item; exercise: Exercise; lastNote?: string; myId?: string; comments?: Comment[];
  } = $props();

  const log = $derived(week.logs[item.id]);
  let open = $state(false);
  let details = $state(false);
  let actual = $state<Values>({});
  let rpe = $state<number | null>(null);
  let note = $state('');
  let flexibility = $state<number | null>(null);
  const today = () => dayOf(new Date());
  let day = $state(today());

  function expand() {
    open = !open;
    details = false;
    if (open) {
      actual = { ...item.target, ...(log?.actual ?? {}) };
      rpe = log?.rpe ?? null;
      note = log?.note ?? '';
      flexibility = log?.flexibility ?? null;
      day = log ? dayOf(log.logged_at) : today();
    }
  }

  // Without details, one tap on the RPE logs the target as done.
  function tap(r: number) {
    rpe = r;
    if (!details) save();
  }
  // The RPE feeds next week's suggestion. Without one (Suggest off), it's optional: a tap on the circle logs the target as done.
  const rpeOptional = $derived(!exercise.coach_enabled);
  function quickDone() {
    void saveLog(week, { week_item_id: item.id, done: true, rpe: null, actual: { ...item.target }, note: null, flexibility: null, logged_at: loggedAt(today(), undefined) });
  }
  function save() {
    if (rpe == null && !rpeOptional) return;
    void saveLog(week, { week_item_id: item.id, done: true, rpe, actual: { ...actual }, note: note.trim() || null, flexibility, logged_at: loggedAt(day || today(), log?.logged_at) });
    open = false;
  }
  function skip() {
    void saveLog(week, { week_item_id: item.id, done: false, rpe: null, actual: {}, note: note.trim() || null, flexibility: null, logged_at: loggedAt(day || today(), log?.logged_at) });
    open = false;
  }
  function clear() {
    void clearLog(week, item.id);
    open = false;
  }

  // The item's own type: a log made before the type was corrected keeps its numbers.
  const isSession = $derived(item.type === 'SESSION');
  const fields = $derived(fieldsFor(item.type, item.target));
  const sub = $derived([
    formatTarget(item.type, log?.done ? { ...item.target, ...log.actual } : item.target),
    exercise.sessions_per_week > 1 ? `${sessionPlace(item, week.items)}/${exercise.sessions_per_week}` : '',
  ].filter(Boolean).join(' · '));
</script>

<div class="card" class:skipped={log && !log.done && !open}>
  <div class="top">
  <button class="body" onclick={expand} aria-expanded={open}>
    <ExerciseIcon of={{ ...exercise, ...exercise.library }} />
    <span class="text">
      <strong>{exercise.name}</strong>
      <span class="muted">{sub}</span>
    </span>
    {#if comments?.length}<span class="count" aria-label={`${comments.length} comment${comments.length > 1 ? 's' : ''}`}><Icon name="message-circle" size={16} />{comments.length}</span>{/if}
    {#if log?.pending && syncState.pending > 0}<span title="Waiting to sync">⏳</span>{/if}
    {#if log?.done}<span class="rpe">{effort(log.rpe)}</span>
    {:else if log}<span class="muted">skipped</span>
    {:else if !rpeOptional}<span class="todo" aria-hidden="true"></span>{/if}
  </button>
  {#if !log && rpeOptional}<button class="tick" aria-label={`Mark ${exercise.name} done`} onclick={quickDone}></button>{/if}
  </div>

  {#if open}
    <div class="edit">
      {#if exercise.coach_enabled && item.reason}<p class="muted">{item.reason}</p>{/if}
      {#if lastNote}<p class="muted">Last week: {lastNote}</p>{/if}
      <ExerciseInfo name={exercise.name} {...howTo(exercise, exercise.library)} />

      <div class="spread"><span class="muted">How hard was it?{rpeOptional ? ' (optional)' : ''}</span><span class="muted">RPE</span></div>
      <div class="chips" role="group" aria-label="RPE">
        {#each Array.from({ length: 10 }, (_, i) => i + 1) as r}
          <button class="chip" class:on={rpe === r} onclick={() => tap(r)} aria-label={`RPE ${r}`} aria-pressed={rpe === r}>{r}</button>
        {/each}
      </div>

      {#if details}
        <div class="row">
          {#each fields as f}
            <span>
              <label for={`${item.id}-${f}`}>{LABEL[f]}</label>
              <input id={`${item.id}-${f}`} type="number" inputmode="decimal" step={f === 'added_kg' || f === 'edge_mm' ? 0.5 : 1} min="0"
                value={actual[f] ?? ''} oninput={(e) => { const v = (e.currentTarget as HTMLInputElement).value; actual[f] = v === '' ? null : Number(v); }} />
            </span>
          {/each}
        </div>
        {#if item.type === 'TIMED' && item.target.seconds == null}
          <label for={`${item.id}-flex`}>Flexibility (1 stiff, 5 loose)</label>
          <div class="chips five" id={`${item.id}-flex`}>
            {#each [1, 2, 3, 4, 5] as f}
              <button class="chip" class:on={flexibility === f} onclick={() => (flexibility = f)}>{f}</button>
            {/each}
          </div>
        {/if}
        <label for={`${item.id}-day`}>Day</label>
        <input id={`${item.id}-day`} type="date" max={today()} bind:value={day} />
        <label for={`${item.id}-note`}>{isSession ? 'Session note' : 'Note'}</label>
        <textarea id={`${item.id}-note`} rows={isSession ? 3 : 2} bind:value={note}></textarea>
        <div class="row actions"><button class="primary" disabled={rpe == null && !rpeOptional} onclick={save}>Save</button></div>
      {:else if log?.note}
        <p class="muted">“{log.note}”</p>
      {/if}
      <div class="row actions">
        {#if !details}<button class="link" onclick={() => (details = true)}>{isSession ? 'Add note' : 'Numbers & note'}</button>{/if}
        {#if log && !log.done}<button onclick={clear}>Undo skip</button>
        {:else}
          <button class="link" onclick={skip}>Skip</button>
          {#if log}<button class="link" onclick={clear}>Clear</button>{/if}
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
  /* The circle as a button: 44 px to tap, the same 22 px circle to see. */
  .tick { all: unset; flex: none; width: 44px; height: 44px; margin: -11px -7px -11px 0; display: grid; place-items: center; cursor: pointer; border-radius: 50%; }
  .tick::before { content: ''; width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d5d6dc; box-sizing: border-box; }
  .tick:hover::before { border-color: var(--muted); }
  .tick:focus-visible { outline: 2px solid var(--text); }
  .todo { width: 22px; height: 22px; border-radius: 50%; border: 2px solid #d5d6dc; flex: none; margin-right: 4px; }
  .chips { display: grid; grid-template-columns: repeat(10, 1fr); gap: 4px; margin-top: 6px; }
  .chips.five { grid-template-columns: repeat(5, 1fr); }
  .chip { padding: 0; min-height: 44px; border-radius: 10px; font-size: 15px; }
  .chip.on { background: var(--text); color: #fff; }
  .skipped { opacity: 0.6; }
  .edit { margin-top: 12px; }
  .actions { margin-top: 12px; gap: 16px; }
  .edit-ex { margin-left: auto; }
</style>
