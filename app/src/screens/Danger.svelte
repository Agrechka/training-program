<script lang="ts">
  // Red actions at the bottom of a page. Each asks first.
  import { deletedCache } from '../lib/data.svelte.ts';
  let { actions, after }: {
    actions: { label: string; ask: string; run: () => Promise<void> }[];
    /** Runs instead of going to My week, for actions that can be undone later. */
    after?: () => void | Promise<void>;
  } = $props();
  let asking = $state(-1);
  let busy = $state(false);
  let error = $state('');

  async function go(f: () => Promise<void>) {
    busy = true;
    error = '';
    try {
      await f();
      if (after) {
        asking = -1;
        await after();
        busy = false;
        return;
      }
      deletedCache();
      if (['', '#/'].includes(location.hash)) location.reload(); // already there: show the new state
      else location.hash = '/';
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
</script>

<section aria-label={after ? 'More' : 'Can’t be undone'}>
  {#each actions as a, i}
    {#if asking === i}
      <p>{a.ask}{#if !after} <strong>This can’t be undone.</strong>{/if}</p>
      <div class="row">
        <button class="red" disabled={busy} onclick={() => go(a.run)}>Yes, {a.label.toLowerCase()}</button>
        <button class="link" onclick={() => (asking = -1)}>Cancel</button>
      </div>
    {:else}
      <button class="red wide" disabled={busy} onclick={() => { asking = i; error = ''; }}>{a.label}</button>
    {/if}
  {/each}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</section>

<style>
  section { background: #fdeeee; border-radius: 18px; padding: 14px; margin: 36px 0 12px; display: grid; gap: 10px; }
  .red { background: #c62f2f; color: #fff; }
</style>
