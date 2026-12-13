<script lang="ts">
  import { onMount } from 'svelte';
  import type { CatalogExercise } from 'coach-core';
  import { isSame, matches, searchCatalog, searchExercises, subtitle, type FoundExercise, type LibraryExercise } from '../lib/library.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import Icon from './Icon.svelte';

  export type Pick = { from: 'mine'; e: LibraryExercise } | { from: 'catalog'; e: CatalogExercise } | { from: 'climber'; e: FoundExercise };
  let { mine, busy, failed, onpick, onnew, onclose }: {
    mine: LibraryExercise[]; busy: boolean; failed: string; onpick: (p: Pick) => void; onnew: (name: string) => void; onclose: () => void;
  } = $props();

  let q = $state('');
  let found = $state<FoundExercise[]>([]);
  let error = $state('');
  let input: HTMLInputElement;
  let timer: ReturnType<typeof setTimeout>;
  let run = 0;

  async function search() {
    const n = ++run;
    try {
      const r = await searchExercises(q);
      if (n === run) { found = r; error = ''; }
    } catch {
      if (n === run) error = 'Can’t search other climbers’ exercises right now.';
    }
  }
  function typed() {
    clearTimeout(timer);
    timer = setTimeout(() => void search(), 250);
  }
  onMount(() => {
    input.focus();
    void search();
    return () => clearTimeout(timer);
  });

  const own = $derived(mine.filter((e) => matches(q, e)));
  const recommended = $derived(searchCatalog(q).filter((e) => !mine.some((m) => isSame(m, e))));
  const others = $derived(found.filter((e) => !e.mine && !recommended.some((r) => isSame(r, e))));
</script>

{#snippet hit(p: Pick, sub: string)}
  <button class="hit" disabled={busy} onclick={() => onpick(p)}>
    <ExerciseIcon of={p.e} size={40} />
    <span class="text"><strong>{p.e.name}</strong><span class="muted">{sub}</span></span>
  </button>
{/snippet}

<svelte:window onkeydown={(e) => e.key === 'Escape' && onclose()} />
<div class="sheet" role="dialog" aria-modal="true" aria-label="Add an exercise"><div class="inner">
  <div class="top">
    <div class="search"><Icon name="search" size={20} /><input type="search" bind:this={input} bind:value={q} oninput={typed}
      placeholder="Search exercises" aria-label="Search exercises" /></div>
    <button class="link" onclick={onclose}>Cancel</button>
  </div>
  <div class="list">
    {#if own.length}<h2>My exercises</h2>{#each own as e (e.id)}{@render hit({ from: 'mine', e }, subtitle(e))}{/each}{/if}
    {#if recommended.length}<h2>Recommended</h2>{#each recommended as e (e.id)}{@render hit({ from: 'catalog', e }, subtitle(e))}{/each}{/if}
    {#if others.length}<h2>From climbers</h2>{#each others as e (e.id)}{@render hit({ from: 'climber', e }, `${subtitle(e)} · ${e.owner_name}`)}{/each}{/if}
    {#if !own.length && !recommended.length && !others.length}<p class="muted">Nothing found.</p>{/if}
    {#if error}<p class="muted">{error}</p>{/if}
  </div>
  {#if failed}<p class="error" role="alert">{failed}</p>{/if}
  <button class="wide" disabled={busy} onclick={() => onnew(q.trim())}>+ New exercise{q.trim() ? ` “${q.trim()}”` : ''}</button>
</div></div>

<style>
  .sheet { position: fixed; inset: 0; z-index: 10; background: var(--bg); padding: calc(12px + env(safe-area-inset-top)) 16px calc(12px + env(safe-area-inset-bottom)); }
  .inner { max-width: 528px; height: 100%; margin: 0 auto; display: flex; flex-direction: column; }
  .top { display: flex; align-items: center; gap: 10px; }
  .search { position: relative; flex: 1; }
  .search :global(svg) { position: absolute; left: 14px; top: 13px; color: var(--muted); pointer-events: none; }
  .search input { padding-left: 42px; }
  .list { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; margin: 8px 0; }
  h2 { font-size: 13px; color: var(--muted); margin: 12px 0 4px; }
  .hit { display: flex; align-items: center; gap: 12px; width: 100%; background: none; padding: 6px 4px; text-align: left; }
  .text { display: flex; flex-direction: column; min-width: 0; font-weight: 400; }
  .text strong { font-weight: 500; overflow-wrap: anywhere; }
  .wide { overflow-wrap: anywhere; flex: none; }
</style>
