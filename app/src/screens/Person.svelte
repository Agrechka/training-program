<script lang="ts">
  import { onMount } from 'svelte';
  import { isDeload, THEME_LABEL } from 'coach-core';
  import { me } from '../lib/data.svelte.ts';
  import { achievementsOf, commentsFor, friendWeek, type Achievement, type Comment, type FriendWeek } from '../lib/social.ts';
  import { effort, formatTarget, performed } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Comments from './Comments.svelte';
  import Danger from './Danger.svelte';
  import FriendButtons from './FriendButtons.svelte';
  import Avatar from './Avatar.svelte';
  import Mantra from './Mantra.svelte';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import { act, person, type Person } from '../lib/friends.svelte.ts';

  let { id }: { id: string } = $props();
  let who = $state<Person | null>(null);
  let week = $state<FriendWeek | null>(null);
  let achievements = $state<Achievement[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let hidden = $state(false);
  let error = $state('');

  onMount(load);
  async function load() {
    error = '';
    try {
      myId = await me();
      void loadPictures([id]);
      const p = await person(id);
      who = p;
      hidden = !p?.visible;
      if (hidden) return void (week = null);
      [week, achievements] = await Promise.all([friendWeek(id), achievementsOf(id)]);
      comments = await commentsFor(week.items.map((i) => i.id), achievements.map((a) => a.id));
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const run = (a: 'remove' | 'block') => async () => { await act(a, id); };
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
{#if who}
  <div class="spread"><div class="head"><Avatar {id} size={64} zoom name={who.name} /><div class="who"><h1>{who.name}</h1><Mantra {id} lines={3} /></div></div><FriendButtons person={who} onchange={load} /></div>
{/if}
{#if hidden}
  <p class="muted">{!who ? 'This profile isn’t available.' : who.relation === 'blocked' ? 'You blocked this person. You don’t see each other’s profiles, activity or comments.'
    : who.relation === 'asked' ? 'This profile is private. You’ll see their training once they accept.' : 'This profile is private. Only friends see their training.'}</p>
{:else if week}
  {#if week.program}
    <h2>{week.program.cycle.name}</h2>
    <p><strong>Goal:</strong> {week.program.cycle.goal}</p>
    <p class="muted">{THEME_LABEL[week.program.theme]} · {isDeload(week.weekNo, week.program.weeks) ? 'deload week' : `week ${week.weekNo} of ${week.program.weeks}`}</p>
    {#each week.items as it (it.id)}
      <div class="card">
        <div class="row" style="flex-wrap:nowrap;gap:12px">
          <ExerciseIcon of={{ ...it, ...it.library }} />
          <div style="flex:1;min-width:0"><strong>{it.name}</strong>
            <div class="muted">{formatTarget(it.type, performed(it.target, it.log?.actual))}</div></div>
          <span class="muted">{it.log ? (it.log.done ? effort(it.log.rpe) : 'skipped') : ''}</span>
        </div>
        {#if it.session_no === 1 && (it.library?.description || it.library?.image_path)}
          <details>
            <summary class="muted">How to</summary>
            <ExerciseInfo name={it.name} {...it.library} />
          </details>
        {/if}
        {#if it.log?.note}<div class="muted">“{it.log.note}”</div>{/if}
        <Comments target={{ week_item_id: it.id }} ownerId={id} {myId} bind:comments={comments[it.id]} />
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
{#if who && who.relation !== 'me' && who.relation !== 'blocked'}
  <Danger after={load} actions={[
    ...(who.relation === 'friend' ? [{ label: 'Remove friend', ask: `Remove ${who.name}? You’ll both need to ask again to be friends.`, run: run('remove') }] : []),
    { label: 'Block', ask: `Block ${who.name}? They can’t see you, comment, or ask to be your friend, and you won’t see them. Their comments on your profile are deleted for good.`, run: run('block') },
  ]} />
{/if}
{#if error}<p class="error">{error}</p>{/if}

<style>
  .head { display: flex; align-items: center; gap: 12px; min-width: 0; }
  .head h1 { margin: 0; overflow-wrap: anywhere; }
  .who { min-width: 0; }
</style>
