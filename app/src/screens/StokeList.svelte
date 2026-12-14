<script lang="ts">
  // The fist bumps and comments others left on my training and achievements, new ones first.
  import { onMount } from 'svelte';
  import { THEME_LABEL, weekName } from 'coach-core';
  import { me } from '../lib/data.svelte.ts';
  import { when } from '../lib/dates.ts';
  import { markSeen, PAGE, stokes, targetOf, type Stoke } from '../lib/news.svelte.ts';
  import { commentsFor, type Comment } from '../lib/social.ts';
  import Comments from './Comments.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let list = $state<Stoke[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let more = $state(false);
  let busy = $state(true);
  let error = $state('');

  async function load() {
    busy = true;
    error = '';
    try {
      myId = await me();
      const page = await stokes(list.length);
      Object.assign(comments, await commentsFor(page.flatMap((c) => c.week_item_id ?? []), page.flatMap((c) => c.achievement_id ?? [])));
      const first = !list.length;
      // One may have moved up since the last page.
      list = [...list, ...page.filter((c) => !list.some((x) => targetOf(x) === targetOf(c)))];
      more = page.length === PAGE;
      if (first && page[0]?.new) await markSeen(page[0].at);
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
  onMount(load);
</script>

{#each list as c (targetOf(c))}
  <div class="card" class:new={c.new}>
    <div class="item">
      <ExerciseIcon of={c} trophy={!!c.achievement_id} />
      <div class="text">
        <strong>{c.title}{#if c.new}<span class="sr"> (new)</span>{/if}</strong>
        <span class="muted">{#if c.program_id}<button class="link where" onclick={() => (location.hash = `/logbook/block/${c.program_id}/${c.week_no}`)}>{THEME_LABEL[c.theme!]} › {weekName(c.week_no!, c.weeks!)}</button>{:else}Achievement{/if} · {when(c.at)}</span>
      </div>
    </div>
    <Comments target={c.week_item_id ? { week_item_id: c.week_item_id } : { achievement_id: c.achievement_id! }} ownerId={myId} {myId} names bind:comments={comments[targetOf(c)]} />
  </div>
{:else}
  {#if !busy && !error}<p class="muted">Nothing yet. Fist bumps and comments on your training show up here.</p>{/if}
{/each}
{#if error}<p class="error">{error}</p>{/if}
{#if busy}<p class="muted">Loading…</p>{:else if more}<button class="wide" onclick={load}>Show older</button>{/if}

<style>
  .item { display: flex; gap: 12px; align-items: center; }
  .text { flex: 1; min-width: 0; }
  .text strong { display: block; font-weight: 500; overflow-wrap: anywhere; }
  .where { padding: 0; font-size: 13px; }
  .new { background: #fffaec; }
  /* Said by screen readers, which don't tell the colour. */
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
