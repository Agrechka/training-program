<script lang="ts">
  // Between blocks: the training program, where it is, and the next step.
  import { CLIMBING_LABEL, isOptional, nextPhase, PHASE_ORDER, THEME_LABEL } from 'coach-core';
  import type { Cycle } from '../lib/data.svelte.ts';
  import Danger from './Danger.svelte';
  import { finishCycle } from '../lib/data.svelte.ts';
  import Icon from './Icon.svelte';

  let { cycle }: { cycle: Cycle } = $props();
  const last = $derived(cycle.blocks.at(-1)?.theme ?? null);
  const next = $derived(nextPhase(last, cycle.climbing));
  const phases = $derived(PHASE_ORDER.filter((t) => !isOptional(t, cycle.climbing) || cycle.blocks.some((b) => b.theme === t)));
</script>

<section>
  <div class="top"><span>{CLIMBING_LABEL[cycle.climbing]}</span>
    <button class="icon" aria-label="Edit training program" title="Edit training program" onclick={() => (location.hash = '/program')}><Icon name="pencil" size={20} /></button></div>
  <h1>{cycle.name}</h1>
  <p>Goal: {cycle.goal}</p>
</section>
<ol>
  {#each phases as t}
    {@const done = cycle.blocks.some((b) => b.theme === t)}
    <li class:done class:next={t === next}><span class="dot">{#if done}<Icon name="check" size={16} />{/if}</span>{THEME_LABEL[t]}
      {#if done}<span class="muted">done</span>{:else if t === next}<span class="muted">next</span>{/if}</li>
  {/each}
</ol>
{#if next}
  <button class="primary wide" onclick={() => (location.hash = '/editor')}>Create the {THEME_LABEL[next].toLowerCase()} block</button>
{:else}
  <p>All blocks are done. Did you reach your goal?</p>
  <Danger actions={[{ label: 'End training program', ask: 'End it and start a new one? Your logs stay.', run: () => finishCycle(cycle) }]} />
{/if}

<style>
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  .top { display: flex; justify-content: space-between; align-items: center; font-size: 14px; color: #c9cbd3; }
  .top .icon { color: #fff; margin-right: -10px; }
  h1 { font-size: 20px; margin: 2px 0 4px; overflow-wrap: anywhere; }
  section p { font-size: 13px; color: #c9cbd3; margin: 0; overflow-wrap: anywhere; }
  ol { list-style: none; padding: 0 6px; margin: 20px 0; display: grid; gap: 12px; }
  li { display: flex; align-items: center; gap: 12px; color: var(--muted); }
  li.next { color: var(--text); font-weight: 500; }
  li .muted { margin-left: auto; font-weight: 400; }
  .dot { width: 24px; height: 24px; border-radius: 50%; border: 2px solid #d5d6dc; display: grid; place-items: center; }
  .next .dot { border-color: var(--text); }
  .done .dot { background: var(--green); border-color: var(--green); color: var(--text); }
</style>
