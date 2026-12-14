<script lang="ts">
  import { onMount } from 'svelte';
  import { CLIMBING_LABEL, THEME_LABEL, type Climbing } from 'coach-core';
  import { currentCycle, deleteCycle, finishCycle, saveCycle, type Cycle } from '../lib/data.svelte.ts';
  import Danger from './Danger.svelte';
  import { programs } from '../lib/logbook.ts';
  import ExportButton from './ExportButton.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let cycle = $state<Cycle | null>(null);
  let name = $state('');
  let goal = $state('');
  let climbing = $state<Climbing | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let error = $state('');

  const STYLE = {
    bouldering: { icon: 'bouldering', type: 'SESSION' },
    sport: { icon: 'rope-climbing', type: 'SESSION' },
    both: { icon: 'mountain', type: 'SESSION' },
  } as const;

  onMount(async () => {
    try {
      cycle = await currentCycle();
      if (cycle) ({ name, goal, climbing } = cycle);
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  async function save() {
    error = '';
    if (!name.trim()) return void (error = 'Give it a name.');
    if (!goal.trim()) return void (error = 'Set your goal.');
    if (!climbing) return void (error = 'Choose what you are training for.');
    busy = true;
    try {
      await saveCycle(cycle?.id ?? null, { name: name.trim(), goal: goal.trim(), climbing });
      location.hash = cycle ? '/' : '/editor';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
</script>

<button class="link" onclick={() => (location.hash = '/')}>‹ Back</button>
<h1>{cycle ? 'Training program' : 'New training program'}</h1>
{#if loaded}
  <label for="p-name">Name</label>
  <input id="p-name" maxlength="100" bind:value={name} placeholder="Winter 2027" />
  <label for="p-goal">Final goal</label>
  <textarea id="p-goal" rows="2" maxlength="500" bind:value={goal} placeholder="e.g. Send my 7C project"></textarea>
  <p class="label" id="p-style">What are you training for?</p>
  <div class="styles" role="group" aria-labelledby="p-style">
    {#each Object.entries(CLIMBING_LABEL) as [c, label]}
      <button class:on={climbing === c} aria-pressed={climbing === c} onclick={() => (climbing = c as Climbing)}>
        <ExerciseIcon of={STYLE[c as Climbing]} size={52} />{label}
      </button>
    {/each}
  </div>
  {#if cycle?.blocks.length}<p class="muted">Blocks so far: {cycle.blocks.map((b) => THEME_LABEL[b.theme]).join(', ')}. A change applies to the next blocks.</p>{/if}
  {#if error}<p class="error">{error}</p>{/if}
  <button class="primary wide" style="margin-top:18px" disabled={busy} onclick={save}>{cycle ? 'Save' : 'Create training program'}</button>
  {#if cycle}
    {@const c = cycle}
    {#if c.blocks.length}<ExportButton load={async () => (await programs()).find((p) => p.id === c.id)} />{/if}
    <Danger actions={[
      { label: 'End training program', ask: 'End this training program? Your logs stay, and you can start a new program.', run: () => finishCycle(c) },
      { label: 'Delete training program', ask: 'Delete this training program with all its blocks, logs and comments? Your exercises stay.', run: () => deleteCycle(c.id) },
    ]} />
  {/if}
{:else if error}
  <p class="error">{error}</p>
{:else}
  <p class="muted">Loading…</p>
{/if}

<style>
  .label { font-size: 13px; color: var(--muted); margin: 14px 0 6px; }
  .styles { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .styles button { display: grid; justify-items: center; align-content: start; gap: 8px; padding: 14px 4px; background: var(--card); box-shadow: var(--shadow); border-radius: 18px; font-size: 13px; }
  .styles button.on { box-shadow: 0 0 0 2px var(--text); }
</style>
