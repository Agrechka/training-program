<script lang="ts">
  // What I did the last time, with an RPE, in one line: "Last log", date, numbers, RPE.
  import type { Past } from '../lib/data.svelte.ts';
  import { effort, formatTarget } from '../lib/values.ts';

  let { past }: { past: Past } = $props();
  const day = $derived(new Date(past.logged_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(new Date(past.logged_at).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }));
  const numbers = $derived(formatTarget(past.type, past.values).replace(/^session$/, ''));
</script>

<div class="last" role="note" aria-label="Last log">
  <span class="label">Last log</span><span class="day">{day}</span><span class="numbers">{numbers}</span><span class="day">{effort(past.rpe)}</span>
</div>

<style>
  .last { display: flex; align-items: baseline; gap: 10px; margin: 10px 0; font-size: 13px; color: var(--muted); }
  .label { flex: none; color: var(--text); font-weight: 500; }
  .day { flex: none; }
  .numbers { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
