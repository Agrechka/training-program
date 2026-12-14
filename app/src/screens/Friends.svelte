<script lang="ts">
  import { onMount } from 'svelte';
  import { me } from '../lib/data.svelte.ts';
  import { when } from '../lib/dates.ts';
  import { commentsFor, feed, type Comment, type FeedItem } from '../lib/social.ts';
  import { formatTarget } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import FriendList from './FriendList.svelte';
  import { requests } from '../lib/friends.svelte.ts';
  import { news } from '../lib/news.svelte.ts';
  import StokeList from './StokeList.svelte';
  import Nav from './Nav.svelte';
  import Comments from './Comments.svelte';

  let { tab }: { tab: 'feed' | 'stokes' | 'list' } = $props();
  let items = $state<FeedItem[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      myId = await me();
      if (tab === 'feed') {
        items = await feed();
        comments = await commentsFor(
          items.flatMap((i) => i.week_item_id ?? []),
          items.filter((i) => i.kind === 'achievement').map((i) => i.id),
        );
      }
    } catch (e) {
      error = (e as Error).message;
    }
    loaded = true;
  });

</script>

<Nav current="friends" />
<h1>Friends</h1>
<div class="tabs">
  <button class:on={tab === 'feed'} onclick={() => (location.hash = '/friends')}>Feed</button>
  <button class:on={tab === 'stokes'} onclick={() => (location.hash = '/friends/stokes')}>Stokes{#if news.stokes}<span class="badge" aria-label={`${news.stokes} new stoke${news.stokes > 1 ? 's' : ''}`}>{news.stokes > 9 ? '9+' : news.stokes}</span>{/if}</button>
  <button class:on={tab === 'list'} onclick={() => (location.hash = '/friends/list')}>Friends{#if requests.count}<span class="badge" aria-label={`${requests.count} friend request${requests.count > 1 ? 's' : ''}`}>{requests.count}</span>{/if}</button>
</div>
{#if error}<p class="error">{error}</p>{/if}
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if tab === 'list'}
  <FriendList />
{:else if tab === 'stokes'}
  <StokeList />
{:else}
  {#each items as it (it.kind + it.id)}
    <div class="card">
      <div class="item">
        <ExerciseIcon of={it} trophy={it.kind === 'achievement'} />
        <div class="text">
          <strong>{it.title}</strong>
          <span class="muted">
            <button class="link who" onclick={() => (location.hash = `/person/${it.user_id}`)}>{it.display_name || 'Climber'}</button>
            · {when(it.at)}
          </span>
        </div>
        <div class="right">
          {#if it.kind === 'achievement'}
            <strong>{it.grade}</strong><span class="muted">{it.style}</span>
          {:else}
            <span>{it.type ? formatTarget(it.type, { ...it.target, ...it.actual }) : ''}</span>
            {#if it.rpe}<span class="muted">RPE {it.rpe}</span>{/if}
          {/if}
        </div>
      </div>
      {#if it.note}<div class="muted">“{it.note}”</div>{/if}
      <Comments target={it.week_item_id ? { week_item_id: it.week_item_id } : { achievement_id: it.id }} ownerId={it.user_id} {myId}
        bind:comments={comments[it.week_item_id ?? it.id]} />
    </div>
  {:else}
    {#if !error}<p class="muted">Nothing in your feed yet. What your friends log shows up here.</p><button onclick={() => (location.hash = '/friends/list')}>Find friends</button>{/if}
  {/each}
{/if}

<style>
  .tabs { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 16px; }
  .tabs button { flex: 1; background: none; color: var(--muted); padding: 8px 2px; font-size: 14px; white-space: nowrap; }
  .tabs button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .badge { display: inline-block; min-width: 20px; margin-left: 4px; padding: 0 5px; border-radius: 10px; background: #c62f2f; color: #fff; font-size: 12px; line-height: 20px; }
  .item { display: flex; gap: 12px; align-items: center; }
  .text { flex: 1; min-width: 0; }
  .text strong, .right strong { display: block; font-weight: 500; }
  .right { text-align: right; display: flex; flex-direction: column; font-size: 14px; max-width: 45%; }
  .who { color: var(--text); padding: 0; font-size: 13px; }
</style>
