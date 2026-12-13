<script lang="ts">
  import { onMount } from 'svelte';
  import { copyExercise, kindOf, myExercises, searchExercises, type FoundExercise, type LibraryExercise } from '../lib/library.ts';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Nav from './Nav.svelte';

  let { tab }: { tab: 'mine' | 'search' } = $props();
  let mine = $state<LibraryExercise[] | null>(null);
  let found = $state<FoundExercise[] | null>(null);
  let q = $state('');
  let copying = $state('');
  let error = $state('');

  onMount(async () => {
    if (tab === 'search') return search();
    try {
      mine = await myExercises();
    } catch (e) {
      error = (e as Error).message;
    }
  });

  let timer: ReturnType<typeof setTimeout>;
  let run = 0;
  async function search() {
    const n = ++run;
    error = '';
    try {
      const r = await searchExercises(q);
      if (n === run) found = r; // ignore answers to older queries
    } catch (e) {
      if (n === run) error = (e as Error).message;
    }
  }
  function typed() {
    clearTimeout(timer);
    timer = setTimeout(search, 250);
  }

  async function copy(e: FoundExercise) {
    copying = e.id;
    error = '';
    try {
      await copyExercise(e);
      await search();
    } catch (err) {
      error = (err as Error).message;
    }
    copying = '';
  }
</script>

<Nav current="exercises" />
<div class="row tabs">
  <button class:on={tab === 'mine'} onclick={() => (location.hash = '/exercises')}>My exercises</button>
  <button class:on={tab === 'search'} onclick={() => (location.hash = '/exercises/search')}>Search exercises</button>
</div>

{#if tab === 'mine'}
  <button onclick={() => (location.hash = '/exercise/new')}>+ New exercise</button>
  {#each mine ?? [] as e (e.id)}
    <div class="card">
      <div class="spread">
        <strong>{e.name}</strong>
        <button class="link" onclick={() => (location.hash = `/exercise/${e.id}`)} aria-label={`Edit ${e.name}`}>Edit</button>
      </div>
      <div class="muted">{kindOf(e)}</div>
      <ExerciseInfo name={e.name} description={e.description} image_path={e.image_path} />
    </div>
  {:else}
    <p class="muted">{mine ? 'Nothing here yet. Exercises from your blocks show up here, or copy one from Search exercises.' : error ? '' : 'Loading…'}</p>
  {/each}
{:else}
  <input type="search" style="width:100%" placeholder="e.g. pull-ups, half crimp, core" bind:value={q} oninput={typed} aria-label="Search exercises" />
  {#each found ?? [] as e (e.id)}
    <div class="card">
      <div class="spread">
        <strong>{e.name}</strong>
        <button class="link" onclick={() => (location.hash = `/person/${e.user_id}`)}>{e.owner_name}</button>
      </div>
      <div class="muted">{kindOf(e)}{e.climbers > 1 ? ` · ${e.climbers} climbers do this` : ''}</div>
      <ExerciseInfo name={e.name} description={e.description} image_path={e.image_path} />
      {#if e.mine}
        <span class="muted">✓ In my exercises</span>
      {:else}
        <button disabled={copying !== ''} onclick={() => copy(e)}>+ Add to my exercises</button>
      {/if}
    </div>
  {:else}
    <p class="muted">{found ? (q.trim() ? 'No public exercise matches.' : 'No public exercises yet. They appear when friends make their profile public.') : error ? '' : 'Loading…'}</p>
  {/each}
{/if}
{#if error}<p class="error">{error}</p>{/if}

<style>
  .tabs { margin-bottom: 12px; gap: 6px; }
  .tabs button { flex: 1; background: none; border-bottom: 2px solid transparent; border-radius: 0; }
  .tabs button.on { border-bottom-color: var(--accent); font-weight: 600; }
</style>
