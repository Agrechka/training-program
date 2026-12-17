<script lang="ts">
  // One line of the logbook; tap for exactly what was planned and logged.
  import { THEME_LABEL, weekName } from 'coach-core';
  import { dayOf, longDay } from '../lib/dates.ts';
  import type { Entry } from '../lib/logbook.ts';
  import { commentsFor, type Comment } from '../lib/social.ts';
  import { effort, formatTarget, performed } from '../lib/values.ts';
  import Comments from './Comments.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let { entry: e, myId, where = false }: { entry: Entry; myId: string; where?: boolean } = $props();
  let open = $state(false);
  let comments = $state<Comment[] | undefined>();

  const planned = $derived(formatTarget(e.type, e.target));
  const logged = $derived(e.log?.done ? formatTarget(e.type, performed(e.target, e.log.actual)) : null);
  function toggle() {
    open = !open;
    if (open && !comments) commentsFor([e.item_id], []).then((c) => (comments = c[e.item_id]), () => {});
  }
</script>

<div class="card" class:missed={!e.log?.done}>
  <button class="body" aria-expanded={open} onclick={toggle}>
    <ExerciseIcon of={{ ...e.exercise, type: e.type, ...e.exercise.library }} />
    <span class="text"><strong>{e.exercise.name}</strong><span class="muted">{logged ?? planned}</span></span>
    {#if e.log?.done}<span class="rpe">{effort(e.log.rpe)}</span>{:else}<span class="muted">{e.log ? 'skipped' : 'not logged'}</span>{/if}
  </button>
  {#if open}
    <dl>
      <dt>Planned</dt><dd>{planned}</dd>
      {#if e.log?.done}<dt>Logged</dt><dd>{logged}</dd>{#if e.log.rpe != null}<dt>Effort</dt><dd>RPE {e.log.rpe}</dd>{/if}{/if}
      {#if e.log?.flexibility}<dt>Flexibility</dt><dd>{e.log.flexibility} of 5</dd>{/if}
      {#if e.log}<dt>Day</dt><dd>{longDay(dayOf(e.log.logged_at))}</dd>{/if}
      {#if e.log?.note}<dt>Note</dt><dd class="note">{e.log.note}</dd>{/if}
      {#if where}<dt>Part of</dt><dd><button class="link" onclick={() => (location.hash = `/logbook/block/${e.block.id}/${e.week_no}`)}>{e.block.program} › {THEME_LABEL[e.block.theme]} › {weekName(e.week_no, e.block.weeks)}</button></dd>{/if}
    </dl>
    {#if comments}<Comments target={{ week_item_id: e.item_id }} ownerId={myId} {myId} bind:comments />{/if}
  {/if}
</div>

<style>
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .rpe { background: var(--green); border-radius: 10px; padding: 4px 10px; font-size: 13px; font-weight: 500; white-space: nowrap; }
  .missed .body { opacity: 0.55; }
  dl { display: grid; grid-template-columns: 84px 1fr; gap: 6px 10px; margin: 14px 0 4px; font-size: 14px; }
  dt { color: var(--muted); }
  dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
  .note { white-space: pre-wrap; }
  dd .link { padding: 0; color: var(--text); text-decoration: underline; text-underline-offset: 3px; text-align: left; }
</style>
