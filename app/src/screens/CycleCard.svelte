<script lang="ts">
  // Between blocks: the training program, where it is, and the next step.
  import { blockLabel, CLIMBING_LABEL, isOptional, lastPhase, nextPhase, openPhases, PHASE_ORDER, THEME_LABEL } from 'coach-core';
  import type { Cycle } from '../lib/data.svelte.ts';
  import Danger from './Danger.svelte';
  import { finishCycle } from '../lib/data.svelte.ts';
  import Icon from './Icon.svelte';

  let { cycle }: { cycle: Cycle } = $props();
  const last = $derived(lastPhase(cycle.blocks.map((b) => b.theme))); // custom blocks don't count
  const customs = $derived(cycle.blocks.filter((b) => b.theme === 'custom'));
  const next = $derived(nextPhase(last, cycle.climbing));
  const open = $derived(openPhases(last));
</script>

<section>
  <div class="top"><span>{CLIMBING_LABEL[cycle.climbing]}</span>
    <button class="icon" aria-label="Edit training program" title="Edit training program" onclick={() => (location.hash = '/program')}><Icon name="pencil" size={20} /></button></div>
  <h1>{cycle.name}</h1>
  <p>Goal: {cycle.goal}</p>
</section>
<h2>{cycle.blocks.length ? 'Choose your next block' : 'Choose your first block'}</h2>
<ol>
  {#each PHASE_ORDER as t}
    {@const times = cycle.blocks.filter((b) => b.theme === t).length}
    <li class:done={times}>
      <button disabled={!open.includes(t)} aria-label={`Create a ${THEME_LABEL[t].toLowerCase()} block`} onclick={() => (location.hash = `/editor/${t}`)}>
        <span class="dot">{#if times}<Icon name="check" size={16} />{/if}</span>
        <span class="name">{THEME_LABEL[t]}</span>
        <span class="muted">{[times > 1 ? `done ${times}×` : times ? 'done' : '', t === next ? 'suggested' : isOptional(t, cycle.climbing) && !times ? 'optional' : ''].filter(Boolean).join(' · ')}</span>
        {#if open.includes(t)}<Icon name="plus" size={20} />{/if}
      </button>
    </li>
  {/each}
  <li class="custom" class:done={customs.length}>
    <button aria-label="Create a custom block" onclick={() => (location.hash = '/editor/custom')}>
      <span class="dot">{#if customs.length}<Icon name="check" size={16} />{/if}</span>
      <span class="name">Custom<small class="muted">Any time: you choose every exercise</small></span>
      <span class="muted">{customs.map(blockLabel).filter((n) => n !== 'Custom').join(', ') || (customs.length ? 'done' : '')}</span>
      <Icon name="plus" size={20} />
    </button>
  </li>
</ol>
{#if last}<p class="muted">You can repeat a phase or skip ahead, but not go back.</p>{/if}
{#if !next}
  <p>Did you reach your goal?</p>
  <Danger actions={[{ label: 'End training program', ask: 'End it and start a new one? Your logs stay.', run: () => finishCycle(cycle) }]} />
{/if}

<style>
  section { background: var(--text); color: #fff; border-radius: 22px; padding: 12px 18px 18px; box-shadow: 0 12px 28px rgb(23 24 28 / 0.18); }
  .top { display: flex; justify-content: space-between; align-items: center; font-size: 14px; color: #c9cbd3; }
  .top .icon { color: #fff; margin-right: -10px; }
  h1 { font-size: 20px; margin: 2px 0 4px; overflow-wrap: anywhere; }
  section p { font-size: 13px; color: #c9cbd3; margin: 0; overflow-wrap: anywhere; }
  ol { list-style: none; padding: 0; margin: 8px 0; display: grid; gap: 8px; }
  li button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 56px; background: var(--card); box-shadow: var(--shadow); border-radius: 16px; text-align: left; }
  li button:disabled { box-shadow: none; }
  .name { flex: 1; display: flex; flex-direction: column; }
  .name small { font-size: 12.5px; font-weight: 400; }
  .custom { margin-top: 6px; }
  li .muted { font-weight: 400; }
  .dot { flex: none; width: 24px; height: 24px; border-radius: 50%; border: 2px solid #d5d6dc; display: grid; place-items: center; }
  .done .dot { background: var(--green); border-color: var(--green); color: var(--text); }
</style>
