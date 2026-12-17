<script lang="ts">
  // What I did the last time, in two lines.
  import type { Past } from '../lib/data.svelte.ts';
  import { effort, formatTarget } from '../lib/values.ts';

  let { past }: { past: Past } = $props();
  const day = $derived(new Date(past.logged_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(new Date(past.logged_at).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }) }));
  const numbers = $derived(formatTarget(past.type, past.values).replace(/^session$/, ''));
</script>

<div class="last" role="note" aria-label="Last time">
  <span>Last time, {day}: <strong>{effort(past.rpe)}</strong></span>
  {#if numbers}<span>{numbers}</span>{/if}
  {#if past.note}<span class="note">“{past.note}”</span>{/if}
</div>

<style>
  .last { display: grid; gap: 1px; margin: 10px 0; padding-left: 10px; border-left: 2px solid var(--line); font-size: 13px; color: var(--muted); overflow-wrap: anywhere; }
  strong { font-weight: 500; color: var(--text); }
  .note { display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
</style>
