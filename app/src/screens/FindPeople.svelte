<script lang="ts">
  // Find climbers: one box. Empty, public climbers A–Z; letters, anyone whose name starts with them;
  // a whole email address, that person. More load near the bottom. Private ones show only their name.
  import { onMount, tick } from 'svelte';
  import { findPeople, PAGE, type Person } from '../lib/friends.svelte.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import Avatar from './Avatar.svelte';
  import FriendButtons from './FriendButtons.svelte';
  import Icon from './Icon.svelte';
  import Nav from './Nav.svelte';

  type Found = Person & { public: boolean };
  let q = $state('');
  let list = $state<Found[]>([]);
  let more = $state(true);
  let loading = $state(false);
  let error = $state('');
  let run = 0;
  let box: HTMLInputElement;
  let end: HTMLElement;

  /** From the start for a new search, or the next page. */
  async function load(fresh: boolean) {
    const n = fresh ? ++run : run;
    if (fresh) await new Promise((r) => setTimeout(r, 200)); // still typing
    if (n !== run || (!fresh && (loading || !more))) return;
    loading = true;
    try {
      const page = await findPeople(q, fresh ? 0 : list.length);
      if (n !== run) return;
      list = fresh ? page : [...list, ...page];
      more = page.length === PAGE;
      error = '';
      void loadPictures(page.map((p) => p.id));
    } catch (e) {
      if (n === run) error = (e as Error).message;
    } finally {
      if (n === run) loading = false;
    }
    await tick();
    if (more && end.getBoundingClientRect().top < innerHeight + 300) void load(false); // the page isn't full yet
  }
  onMount(() => {
    box.focus();
    void load(true);
    const watch = new IntersectionObserver((e) => { if (e[0].isIntersecting) void load(false); }, { rootMargin: '300px' });
    watch.observe(end);
    return () => watch.disconnect();
  });
  const changed = () => load(true);
  const typed = $derived(q.trim());
</script>

<Nav current="friends" />
<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>Find climbers</h1>
<div class="box"><Icon name="search" size={18} />
  <input bind:this={box} type="search" aria-label="Search climbers" placeholder="A name, or a whole email address" maxlength="120" bind:value={q} oninput={() => load(true)} /></div>
<p class="muted hint">{typed ? (typed.includes('@') ? 'Only a whole email address finds someone, and it stays hidden.' : '') : 'Public climbers, A–Z. Type a name to find anyone.'}</p>
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#each list as p (p.id)}
  <div class="card person">
    <button class="who" onclick={() => (location.hash = `/person/${p.id}`)}><Avatar id={p.id} size={40} />
      <span class="name">{p.name}{#if !p.public}<span class="private" title="Private profile"><Icon name="lock" size={13} />Private</span>{/if}</span></button>
    {#if p.relation === 'friend'}<span class="tag"><Icon name="check" size={13} />Friend</span>
    {:else}<FriendButtons person={p} onchange={changed} compact />{/if}
  </div>
{:else}
  {#if !loading && !error}<p class="muted">{typed ? 'Nobody found. They need a GetStrong account with their name on it.' : 'No public climbers yet.'}</p>{/if}
{/each}
<div bind:this={end} aria-hidden="true"></div>
{#if loading && list.length}<p class="muted center">Loading…</p>{/if}

<style>
  .box { display: flex; align-items: center; gap: 8px; background: var(--field); border-radius: 14px; padding: 0 12px; color: var(--muted); }
  .box input { flex: 1; min-width: 0; background: none; border: 0; padding-left: 0; }
  .box input::-webkit-search-cancel-button { filter: grayscale(1); opacity: 0.5; }
  .hint { min-height: 1.2em; margin: 6px 2px 10px; font-size: 13px; }
  .person { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 60px; padding: 8px 12px; }
  .who { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 0; background: none; padding: 4px 0; text-align: left; font-weight: 500; }
  .name { display: flex; flex-direction: column; min-width: 0; overflow-wrap: anywhere; }
  .private, .tag { display: inline-flex; align-items: center; gap: 3px; font-size: 12px; font-weight: 400; color: var(--muted); }
  .tag { padding: 2px 8px 2px 6px; border-radius: 10px; background: var(--field); font-weight: 500; }
  .center { text-align: center; }
</style>
