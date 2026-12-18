<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { CATALOG, FOCUS_LABEL, inOrder, type CatalogExercise } from 'coach-core';
  import { copyExercise, inMyList, isRecommended, isSame, keepRecommended, myExercises, recommendedOf, searchCatalog, searchExercises, shortOf, subtitle, type FoundExercise, type LibraryExercise } from '../lib/library.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Icon from './Icon.svelte';
  import Legend from './Legend.svelte';
  import Nav from './Nav.svelte';

  let { tab }: { tab: 'mine' | 'app' | 'community' } = $props();
  let mine = $state<LibraryExercise[] | null>(null);
  let found = $state<FoundExercise[] | null>(null);
  let q = $state('');
  let opened = $state('');
  let busy = $state(false);
  let error = $state('');

  onMount(() => void attempt(loadMine));
  // The search stays when switching tabs.
  $effect(() => {
    opened = '';
    if (tab === 'community') untrack(() => void attempt(search));
  });

  async function attempt(f: () => Promise<unknown>) {
    error = '';
    try {
      await f();
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const loadMine = async () => { mine = (await myExercises()).filter(inMyList); };
  const own = $derived(inOrder(mine?.filter((e) => !isRecommended(e)) ?? [], undefined, (e) => e));
  const kept = $derived(inOrder(mine?.flatMap((e) => recommendedOf(e) ?? []) ?? [], undefined, (e) => e));

  let timer: ReturnType<typeof setTimeout>;
  let run = 0;
  async function search() {
    const n = ++run;
    const r = await searchExercises(q);
    if (n === run) found = r; // ignore answers to older queries
  }
  function typed() {
    if (tab !== 'community') return;
    clearTimeout(timer);
    timer = setTimeout(() => void attempt(search), 250);
  }

  const recommended = $derived(inOrder(searchCatalog(q), undefined, (e) => e));
  const have = (e: CatalogExercise) => mine?.some((m) => isSame(m, e)) ?? false;

  async function change(f: () => Promise<unknown>) {
    busy = true;
    await attempt(async () => {
      await f();
      await Promise.all([loadMine(), tab === 'community' ? search() : null]);
    });
    busy = false;
  }
</script>

{#snippet result(key: string, e: CatalogExercise | FoundExercise, sub: string, owned: boolean, image: string | null, act: () => void)}
  <div class="card">
    <div class="item">
      <button class="body" aria-expanded={opened === key} onclick={() => (opened = opened === key ? '' : key)}>
        <ExerciseIcon of={e} />
        <span class="text"><strong>{e.name}</strong><span class="muted">{sub}</span>{#if opened !== key && shortOf(e)}<span class="short">{shortOf(e)}</span>{/if}</span>
      </button>
      {#if owned}
        <span class="have" role="img" aria-label="In my exercises" title="In my exercises"><Icon name="check" /></span>
      {:else}
        <button class="icon plus" disabled={busy} onclick={act} aria-label={`Add ${e.name} to my exercises`} title="Add to my exercises"><Icon name="plus" /></button>
      {/if}
    </div>
    {#if opened === key}
      {#if 'user_id' in e}
        <p class="muted">By <button class="link" onclick={() => (location.hash = `/person/${e.user_id}`)}>{e.owner_name}</button>{e.climbers > 1 ? ` · ${e.climbers} climbers do this` : ''}</p>
      {/if}
      <ExerciseInfo name={e.name} description={recommendedOf(e)?.description ?? e.description} image_path={image} />
      {#if !('user_id' in e)}
        <div class="row">
          <button onclick={() => (location.hash = `/exercise/new/${e.id}`)}>Make my own version</button>
          {#if owned}<button class="link" disabled={busy} onclick={() => change(() => keepRecommended(e, false))}>Remove from my exercises</button>{/if}
        </div>
      {/if}
    {/if}
  </div>
{/snippet}

<Nav current="exercises" />
<div class="tabs">
  <button class:on={tab === 'mine'} onclick={() => (location.hash = '/exercises')}>My exercises</button>
  <button class:on={tab === 'app'} onclick={() => (location.hash = '/exercises/app')}>GetStrong</button>
  <button class:on={tab === 'community'} onclick={() => (location.hash = '/exercises/community')}>Community</button>
</div>

<Legend />
{#if tab === 'mine'}
  {#if own.length}<h2>Made by me</h2>{/if}
  {#each own as e (e.id)}
    <div class="card">
      <button class="body" onclick={() => (location.hash = `/exercise/${e.id}`)}>
        <ExerciseIcon of={e} />
        <span class="text"><strong>{e.name}</strong><span class="muted">{subtitle(e)}</span>{#if shortOf(e)}<span class="short">{shortOf(e)}</span>{/if}</span>
      </button>
    </div>
  {/each}
  {#if kept.length}
    <h2>Saved from GetStrong</h2>
    {#each kept as e (e.id)}
      {@render result(e.id, e, e.focus.map((f) => FOCUS_LABEL[f]).join(' · '), true, null, () => {})}
    {/each}
  {/if}
  {#if mine}
    {#if !mine.length}
      <h1>Nothing here yet</h1>
      <p class="muted">Create your own exercises, or keep the ones you like from GetStrong and Community.</p>
    {/if}
    <div class="actions">
      <button class="wide" onclick={() => (location.hash = '/exercise/new')}>+ New exercise</button>
      <button class="wide" onclick={() => (location.hash = '/exercises/app')}>Find exercises to add</button>
    </div>
  {:else if !error}
    <p class="muted">Loading…</p>
  {/if}
{:else}
  <div class="search"><Icon name="search" size={20} /><input type="search" placeholder={tab === 'app' ? 'Pull-ups, fingers, legs…' : 'Exercise or climber'} bind:value={q} oninput={typed} aria-label="Search exercises" /></div>
  {#if tab === 'app'}
    {#each recommended as e (e.id)}
      {@render result(e.id, e, e.focus.map((f) => FOCUS_LABEL[f]).join(' · '), have(e), null, () => change(() => keepRecommended(e, true)))}
    {:else}
      <p class="muted">Nothing found. Try Community.</p>
    {/each}
  {:else if found}
    {#each found as e (e.id)}
      {@render result(e.id, e, `${subtitle(e)} · ${e.owner_name}`, e.mine, e.image_path, () => change(() => copyExercise(e)))}
    {:else}
      <p class="muted">{q.trim() ? 'Nothing found.' : 'Nothing here yet. Exercises made by your friends and by climbers with a public profile appear here.'}</p>
    {/each}
  {:else if !error}
    <p class="muted">Loading…</p>
  {/if}
{/if}
{#if error}<p class="error">{error}</p>{/if}

<style>
  .tabs { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 16px; }
  .tabs button { flex: 1; background: none; color: var(--muted); padding: 8px; font-size: 14px; }
  .tabs button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .actions { display: grid; gap: 10px; margin-top: 16px; }
  .item { display: flex; align-items: center; }
  .body { all: unset; box-sizing: border-box; display: flex; align-items: center; gap: 12px; width: 100%; flex: 1; min-width: 0; cursor: pointer; border-radius: 12px; }
  .body:focus-visible { outline: 2px solid var(--text); outline-offset: 4px; }
  .text { min-width: 0; display: flex; flex-direction: column; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .short { font-size: 13px; overflow-wrap: anywhere; }
  .have { width: 44px; display: grid; place-items: center; color: #2e7d4f; flex: none; }
  .search { position: relative; }
  .search :global(svg) { position: absolute; left: 14px; top: 13px; color: var(--muted); pointer-events: none; }
  .search input { padding-left: 42px; }
</style>
