<script lang="ts">
  import { onMount } from 'svelte';
  import { THEME_LABEL } from 'coach-core';
  import { me, supabase } from '../lib/data.svelte.ts';
  import { achievementsOf, commentsFor, friendWeek, type Achievement, type Comment, type FriendWeek } from '../lib/social.ts';
  import { formatTarget } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Comments from './Comments.svelte';

  let { id }: { id: string } = $props();
  let name = $state('');
  let week = $state<FriendWeek | null>(null);
  let achievements = $state<Achievement[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let hidden = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      myId = await me();
      const { data: p } = await supabase.from('profiles').select('display_name').eq('id', id).maybeSingle();
      if (!p) return void (hidden = true);
      name = p.display_name || 'Climber';
      [week, achievements] = await Promise.all([friendWeek(id), achievementsOf(id)]);
      const logIds = week.items.flatMap((i) => (i.log ? [i.log.id] : []));
      const all = await commentsFor(logIds, achievements.map((a) => a.id));
      for (const lid of logIds) comments[lid] = all.filter((c) => c.log_id === lid);
      for (const a of achievements) comments[a.id] = all.filter((c) => c.achievement_id === a.id);
    } catch (e) {
      error = (e as Error).message;
    }
  });
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
{#if hidden}
  <h1>Private profile</h1>
  <p class="muted">This climber keeps their training private.</p>
{:else if week}
  <h1>{name}</h1>
  {#if week.program}
    <span class="tag">{THEME_LABEL[week.program.theme]}</span>
    <p><strong>Goal of the cycle:</strong> {week.program.goal}</p>
    <p class="muted">{week.program.name} · week {week.weekNo} of {week.program.weeks}</p>
    {#each week.items as it (it.id)}
      <div class="card">
        <div class="row" style="flex-wrap:nowrap;gap:12px">
          <ExerciseIcon of={{ ...it, ...it.library }} />
          <div style="flex:1;min-width:0"><strong>{it.name}</strong>
            <div class="muted">{formatTarget(it.type, { ...it.target, ...(it.log?.actual ?? {}) })}</div></div>
          <span class="muted">{it.log ? (it.log.done ? `RPE ${it.log.rpe}` : 'skipped') : ''}</span>
        </div>
        {#if it.session_no === 1 && (it.library?.description || it.library?.image_path)}
          <details>
            <summary class="muted">How to</summary>
            <ExerciseInfo name={it.name} {...it.library} />
          </details>
        {/if}
        {#if it.log?.note}<div class="muted">“{it.log.note}”</div>{/if}
        {#if it.log}
          <Comments target={{ log_id: it.log.id }} ownerId={id} {myId} bind:comments={comments[it.log.id]} />
        {/if}
      </div>
    {/each}
  {:else}
    <p class="muted">No active block right now.</p>
  {/if}

  <h2>Achievements</h2>
  {#each achievements as a (a.id)}
    <div class="card">
      🏆 <strong>{a.name}</strong> {a.grade} · {a.style} <span class="muted">· {a.discipline} · {a.date}</span>
      {#if a.note}<div class="muted">{a.note}</div>{/if}
      <Comments target={{ achievement_id: a.id }} ownerId={id} {myId} bind:comments={comments[a.id]} />
    </div>
  {:else}
    <p class="muted">No sends logged yet.</p>
  {/each}
{:else if !error}
  <p class="muted">Loading…</p>
{/if}
{#if error}<p class="error">{error}</p>{/if}
