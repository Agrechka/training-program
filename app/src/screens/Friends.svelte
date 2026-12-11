<script lang="ts">
  import { onMount } from 'svelte';
  import { me } from '../lib/data.svelte.ts';
  import { commentsFor, feed, people, type Comment, type FeedItem, type Profile } from '../lib/social.ts';
  import { formatTarget } from '../lib/values.ts';
  import Nav from './Nav.svelte';
  import Comments from './Comments.svelte';

  let items = $state<FeedItem[]>([]);
  let friends = $state<Profile[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let loaded = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      myId = await me();
      [items, friends] = await Promise.all([feed(), people()]);
      const all = await commentsFor(
        items.filter((i) => i.kind === 'log').map((i) => i.id),
        items.filter((i) => i.kind === 'achievement').map((i) => i.id),
      );
      for (const i of items) comments[i.id] = all.filter((c) => c.log_id === i.id || c.achievement_id === i.id);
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
{#if error}<p class="error">{error}</p>{/if}
{#if loaded}
  {#if friends.length}
    <div class="row">
      {#each friends as f (f.id)}
        <button onclick={() => (location.hash = `/person/${f.id}`)}>{f.display_name || 'Climber'}</button>
      {/each}
    </div>
  {:else}
    <p class="muted">No public friends yet. Friends you invite appear here once they make their profile public.</p>
  {/if}

  {#each items as it (it.kind + it.id)}
    <div class="card">
      <div class="spread">
        <button class="link who" onclick={() => (location.hash = it.user_id === myId ? '/profile' : `/person/${it.user_id}`)}>
          {it.user_id === myId ? 'You' : it.display_name || 'Climber'}
        </button>
        <span class="muted">{when(it.at)}</span>
      </div>
      {#if it.kind === 'achievement'}
        <div>🏆 sent <strong>{it.title}</strong> {it.grade} <span class="muted">({it.style}, {it.discipline})</span></div>
      {:else}
        <div><strong>{it.title}</strong> {it.type ? formatTarget(it.type, { ...it.target, ...it.actual }) : ''}
          {#if it.rpe}<span class="muted">· RPE {it.rpe}</span>{/if}</div>
      {/if}
      {#if it.note}<div class="muted">“{it.note}”</div>{/if}
      <Comments target={it.kind === 'log' ? { log_id: it.id } : { achievement_id: it.id }} ownerId={it.user_id} {myId}
        bind:comments={comments[it.id]} />
    </div>
  {:else}
    <p class="muted">Nothing in the feed yet.</p>
  {/each}
{:else}
  <p class="muted">Loading…</p>
{/if}

<style>
  .who { color: var(--text); font-weight: 600; padding: 0; }
</style>
