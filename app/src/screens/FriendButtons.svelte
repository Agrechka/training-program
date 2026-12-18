<script lang="ts">
  // What I can do about a person: ask, take back, accept, decline, unblock.
  import { act, refreshRequests, type Action, type Person } from '../lib/friends.svelte.ts';

  // compact: in a list of people, a light "+ Add" instead of the black "Add friend".
  let { person, onchange, compact = false }: { person: Person; onchange: () => void | Promise<void>; compact?: boolean } = $props();
  let busy = $state(false);
  let error = $state('');

  async function go(a: Action) {
    busy = true;
    error = '';
    try {
      await act(a, person.id);
      void refreshRequests();
      await onchange();
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
</script>

<div class="row">
  {#if person.relation === 'none'}
    {#if compact}<button class="add" disabled={busy} aria-label={`Add ${person.name} as a friend`} onclick={() => go('ask')}>+ Add</button>
    {:else}<button class="primary" disabled={busy} aria-label={`Add ${person.name} as a friend`} onclick={() => go('ask')}>Add friend</button>{/if}
  {:else if person.relation === 'asked'}
    <span class="muted">Request sent</span><button disabled={busy} aria-label={`Cancel request to ${person.name}`} onclick={() => go('remove')}>Cancel</button>
  {:else if person.relation === 'asks_me'}
    <button class="primary" disabled={busy} aria-label={`Accept ${person.name}`} onclick={() => go('accept')}>Accept</button>
    <button disabled={busy} aria-label={`Decline ${person.name}`} onclick={() => go('remove')}>Decline</button>
  {:else if person.relation === 'blocked'}
    <button disabled={busy} aria-label={`Unblock ${person.name}`} onclick={() => go('unblock')}>Unblock</button>
  {:else if person.relation === 'friend'}
    <span class="muted">Friend</span>
  {/if}
</div>
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .add { min-height: 36px; padding: 6px 14px; font-size: 14px; border-radius: 18px; }
</style>
