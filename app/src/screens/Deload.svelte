<script lang="ts">
  // The fixed week that ends every block, shown while making one.
  import { DELOAD, DELOAD_TEXT } from 'coach-core';
  import { blockWeekTotal, sessionTime } from '../lib/time.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let { weeks }: { weeks: number } = $props();
  const list = DELOAD.map(({ exercise: e, sessions_per_week, target }) =>
    ({ name: e.name, movement_key: e.movement_key, type: e.type, grip: e.grip, coach_enabled: false, sessions_per_week, target, icon: e.icon, color: e.color }));
</script>

<section aria-labelledby="deload">
  <h2 id="deload">Then: deload week <span class="muted">{blockWeekTotal(list)}</span></h2>
  <p class="muted">{weeks > 0 ? `Week ${weeks + 1}, after your ${weeks === 1 ? 'training week' : `${weeks} training weeks`}. ` : ''}{DELOAD_TEXT} Every block ends with it.</p>
  <ul>
    {#each list as e}
      <li><ExerciseIcon of={e} size={40} /><span><strong>{e.name}</strong><span class="muted">{e.sessions_per_week}× a week · {sessionTime(e)}</span></span></li>
    {/each}
  </ul>
</section>

<style>
  section { background: var(--field); border-radius: 18px; padding: 14px; margin: 18px 0; }
  h2 { margin: 0 0 4px; }
  h2 .muted { font-size: 14px; font-weight: 400; margin-left: 6px; }
  ul { list-style: none; margin: 12px 0 0; padding: 0; display: grid; gap: 10px; }
  li { display: flex; align-items: center; gap: 12px; }
  li span { display: flex; flex-direction: column; }
  li strong { font-weight: 500; }
</style>
