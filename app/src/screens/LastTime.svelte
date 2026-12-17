<script lang="ts">
  // What I did the last time, in one line: date, numbers, RPE.
  import type { Past } from '../lib/data.svelte.ts';
  import { effort, formatTarget } from '../lib/values.ts';

  let { past }: { past: Past } = $props();
  const day = $derived(new Date(past.logged_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(new Date(past.logged_at).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }));
  const numbers = $derived(formatTarget(past.type, past.values).replace(/^session$/, ''));
</script>

<div class="last" role="note" aria-label="Last time">
  <span class="day">{day}</span><span class="numbers">{numbers}</span><span class="day">{effort(past.rpe)}</span>
</div>

<style>
  .last { display: flex; gap: 12px; margin: 10px 0; font-size: 13px; color: var(--muted); }
  .day { flex: none; }
  .numbers { flex: 1; min-width: 0; overflow-wrap: anywhere; }
</style>
