<script lang="ts">
  import { dayOf, longDay } from '../lib/dates.ts';
  import { commentsFor, type Achievement, type Comment } from '../lib/social.ts';
  import Comments from './Comments.svelte';
  import DeleteAchievement from './DeleteAchievement.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let { a, myId, ondeleted }: { a: Achievement; myId: string; ondeleted: () => void } = $props();
  let open = $state(false);
  let comments = $state<Comment[] | undefined>();
  function toggle() {
    open = !open;
    if (open && !comments) commentsFor([], [a.id]).then((c) => (comments = c[a.id]), () => {});
  }
</script>

<div class="card">
  <button class="body" aria-expanded={open} onclick={toggle}>
    <ExerciseIcon trophy />
    <span class="text"><strong>{a.name}</strong><span class="muted">{a.style} · {a.discipline}</span></span>
    <strong>{a.grade}</strong>
  </button>
  {#if open}
    <DeleteAchievement {a} {ondeleted}>
      <p class="muted line">{longDay(dayOf(`${a.date}T12:00`))}</p>
      {#if a.note}<p class="note line">{a.note}</p>{/if}
    </DeleteAchievement>
    {#if comments}<Comments target={{ achievement_id: a.id }} ownerId={myId} {myId} bind:comments />{/if}
  {/if}
</div>

<style>
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .line { margin: 8px 0 0; padding-right: 32px; }
  .note { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
