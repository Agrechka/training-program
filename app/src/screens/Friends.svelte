<script lang="ts">
  import { onMount } from 'svelte';
  import { me } from '../lib/data.svelte.ts';
  import { when } from '../lib/dates.ts';
  import { commentsFor, feed, type Comment, type FeedItem } from '../lib/social.ts';
  import { formatTarget, performed } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import FriendList from './FriendList.svelte';
  import { requests } from '../lib/friends.svelte.ts';
  import { news } from '../lib/news.svelte.ts';
  import StokeList from './StokeList.svelte';
  import Nav from './Nav.svelte';
  import Comments from './Comments.svelte';
  import Avatar from './Avatar.svelte';
  import { dayOf } from '../lib/dates.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';

  let { tab }: { tab: 'feed' | 'stokes' | 'list' } = $props();
  let items = $state<FeedItem[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let error = $state('');

  async function load() {
    loaded = false;
    error = '';
    try {
      myId = await me();
      if (tab === 'feed') {
        items = await feed();
        void loadPictures(items.map((i) => i.user_id));
        comments = await commentsFor(
          items.flatMap((i) => i.week_item_id ?? []),
          items.filter((i) => i.kind === 'achievement').map((i) => i.id),
        );
      }
    } catch (e) {
      // Never the browser's own words ("TypeError: Load failed"): report 60a161f2.
      error = /fetch|network|load failed/i.test((e as Error).message ?? '') ? 'Couldn’t load your feed. Are you online?' : 'Couldn’t load your feed.';
    }
    loaded = true;
  }
  onMount(load);

  /** One card per person per day, most recent first. */
  const days = $derived.by(() => {
    const out: { key: string; user_id: string; name: string; at: string; items: FeedItem[] }[] = [];
    for (const it of items) {
      const key = `${it.user_id}/${dayOf(it.at)}`;
      const card = out.find((c) => c.key === key);
      if (card) card.items.push(it);
      else out.push({ key, user_id: it.user_id, name: it.display_name || 'Climber', at: it.at, items: [it] });
    }
    return out;
  });
  /** The exercise whose details and comments are open. */
  let open = $state('');
  const idOf = (it: FeedItem) => it.week_item_id ?? it.id;
</script>

<Nav current="friends" />
<h1>Friends</h1>
<div class="tabs">
  <button class:on={tab === 'feed'} onclick={() => (location.hash = '/friends')}>Feed</button>
  <button class:on={tab === 'stokes'} onclick={() => (location.hash = '/friends/stokes')}>Stokes{#if news.stokes}<span class="badge" aria-label={`${news.stokes} new stoke${news.stokes > 1 ? 's' : ''}`}>{news.stokes > 9 ? '9+' : news.stokes}</span>{/if}</button>
  <button class:on={tab === 'list'} onclick={() => (location.hash = '/friends/list')}>Friends{#if requests.count}<span class="badge" aria-label={`${requests.count} friend request${requests.count > 1 ? 's' : ''}`}>{requests.count}</span>{/if}</button>
</div>
{#if error && loaded}<p class="error" role="alert">{error}</p><button onclick={load}>Try again</button>{/if}
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if tab === 'list'}
  <FriendList />
{:else if tab === 'stokes'}
  <StokeList />
{:else}
  {#each days as d (d.key)}
    <div class="card">
      <button class="who" onclick={() => (location.hash = `/person/${d.user_id}`)}>
        <Avatar id={d.user_id} size={48} />
        <span><strong>{d.name}</strong><span class="muted">{when(d.at)}</span></span>
      </button>
      {#each d.items as it (it.kind + it.id)}
        {@const n = comments[idOf(it)]?.length ?? 0}
        <button class="ex" class:open={open === it.kind + it.id} aria-expanded={open === it.kind + it.id}
          onclick={() => (open = open === it.kind + it.id ? '' : it.kind + it.id)}>
          <ExerciseIcon of={it} trophy={it.kind === 'achievement'} size={30} />
          <span class="name">{it.kind === 'achievement' ? `Sent ${it.title}` : it.title}</span>
          {#if n}<span class="muted count" aria-label={`${n} comment${n > 1 ? 's' : ''}`}>💬 {n}</span>{/if}
        </button>
        {#if open === it.kind + it.id}
          <div class="detail">
            <span>{it.kind === 'achievement' ? `${it.grade} · ${it.style}` : it.type ? formatTarget(it.type, performed(it.target, it.actual)) : ''}{#if it.rpe}<span class="muted"> · RPE {it.rpe}</span>{/if}</span>
            {#if it.note}<div class="muted">“{it.note}”</div>{/if}
            <Comments target={it.week_item_id ? { week_item_id: it.week_item_id } : { achievement_id: it.id }} ownerId={it.user_id} {myId}
              bind:comments={comments[idOf(it)]} />
          </div>
        {/if}
      {/each}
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
  .who { display: flex; gap: 12px; align-items: center; width: 100%; background: none; padding: 0 0 6px; color: var(--text); text-align: left; }
  .who strong { display: block; font-size: 17px; }
  .who .muted { font-size: 13px; font-weight: 400; }
  .ex { display: flex; gap: 10px; align-items: center; width: 100%; background: none; padding: 5px 0; color: var(--text); text-align: left; font-weight: 400; font-size: 14px; }
  .ex .name { flex: 1; min-width: 0; }
  .count { font-size: 12px; }
  .detail { padding: 0 0 6px 40px; font-size: 14px; }
</style>
