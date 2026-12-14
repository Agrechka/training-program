<script lang="ts">
  import type { Snippet } from 'svelte';
  import { deleteAchievement, type Achievement } from '../lib/social.ts';
  import Icon from './Icon.svelte';

  let { a, ondeleted, children }: { a: Achievement; ondeleted: () => void; children: Snippet } = $props();
  let asking = $state(false);
  let busy = $state(false);
  let error = $state('');

  async function remove() {
    busy = true;
    error = '';
    try {
      await deleteAchievement(a.id);
      ondeleted();
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
</script>

<!-- The bin sits in the bottom right corner of what it wraps, so it takes no room of its own. -->
<div class="box">
  {@render children()}
  {#if !asking}<button class="icon bin" aria-label={`Delete ${a.name}`} title="Delete" onclick={() => (asking = true)}><Icon name="trash" size={18} /></button>{/if}
</div>
{#if asking}
  <div class="ask">
    <span class="muted">Delete for good?</span>
    <button class="link red" disabled={busy} onclick={remove}>Delete</button>
    <button class="link" onclick={() => (asking = false)}>Keep</button>
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{/if}

<style>
  .box { position: relative; }
  .bin { position: absolute; right: -13px; bottom: -13px; height: 44px; color: var(--muted); }
  .ask { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 4px; }
  .ask button { padding: 8px 4px; }
  .ask .red { color: #c62f2f; font-weight: 600; }
</style>
