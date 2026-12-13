<script lang="ts">
  import { onMount } from 'svelte';
  import { me } from '../lib/data.svelte.ts';
  import { commentsFor, feed, people, type Comment, type FeedItem, type Profile } from '../lib/social.ts';
  import { formatTarget } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import Icon from './Icon.svelte';
  import Nav from './Nav.svelte';
  import Comments from './Comments.svelte';

  let { tab }: { tab: 'activity' | 'list' } = $props();
  let items = $state<FeedItem[]>([]);
  let friends = $state<Profile[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      myId = await me();
      if (tab === 'list') friends = await people();
      else {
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

  const when = (iso: string) => {
    const d = new Date(iso);
    const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
    return days === 0 ? 'today' : days === 1 ? 'yesterday' : days < 7 ? `${days} days ago` : d.toLocaleDateString();
  };
</script>

<Nav current="friends" />
<h1>Friends</h1>
<div class="tabs">
  <button class:on={tab === 'activity'} onclick={() => (location.hash = '/friends')}>Activity</button>
  <button class:on={tab === 'list'} onclick={() => (location.hash = '/friends/list')}>Friends</button>
</div>
{#if error}<p class="error">{error}</p>{/if}
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if tab === 'list'}
  {#each friends as f (f.id)}
    <button class="friend" onclick={() => (location.hash = `/person/${f.id}`)}><Icon name="user" /><span>{f.display_name || 'Climber'}</span></button>
  {:else}
    {#if !error}<p class="muted">No friends here yet. They appear once they join and make their profile public.</p>{/if}
  {/each}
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
    {#if !error}<p class="muted">No activity yet. When friends with a public profile log training or an achievement, it shows up here.</p>{/if}
  {/each}
{/if}

<style>
  .tabs { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 16px; }
  .tabs button { flex: 1; background: none; color: var(--muted); padding: 8px; font-size: 14px; }
  .tabs button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .friend { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; margin: 8px 0; background: var(--card); box-shadow: var(--shadow); border-radius: 16px; text-align: left; }
  .item { display: flex; gap: 12px; align-items: center; }
  .text { flex: 1; min-width: 0; }
  .text strong, .right strong { display: block; font-weight: 500; }
  .right { text-align: right; display: flex; flex-direction: column; font-size: 14px; max-width: 45%; }
  .who { color: var(--text); padding: 0; font-size: 13px; }
</style>
