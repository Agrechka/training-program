<script lang="ts">
  // Ways to reach the owner, on Profile.
  import { onMount } from 'svelte';
  import { DONATE_URL } from '../lib/contact.ts';
  import { tap } from '../lib/taps.ts';
  import { isFounder, newReports } from '../lib/reports.ts';

  /** Only for the founder: how many reports are new. null: not the founder. */
  let reports = $state<number | null>(null);
  onMount(async () => { if (await isFounder().catch(() => false)) reports = await newReports().catch(() => 0); });
</script>

<section aria-label="Help and contact">
  <h2>Help and contact</h2>
  <a class="line" href="#/report">Report a problem</a>
  <a class="line" href="#/message">Share your thoughts</a>
  {#if DONATE_URL}<a class="line" href={DONATE_URL} target="_blank" rel="noopener" onclick={() => tap('support')}>Support GetStrong</a>{/if}
  {#if reports !== null}<a class="line" href="#/reports">Reported problems{#if reports}<span class="badge">{reports} new</span>{/if}</a>{/if}
  {#if reports !== null}<a class="line" href="#/numbers">Numbers</a>{/if}
</section>

<style>
  section { display: grid; gap: 8px; margin-top: 24px; }
  h2 { margin: 0; }
  .line { display: flex; justify-content: center; align-items: center; gap: 8px; min-height: 44px; border-radius: 12px; background: var(--field); color: var(--text); font-weight: 500; text-decoration: none; }
  .badge { padding: 0 8px; border-radius: 10px; background: #c62f2f; color: #fff; font-size: 12px; line-height: 20px; }
</style>
