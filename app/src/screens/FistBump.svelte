<script lang="ts">
  // Fist bumps on an exercise or achievement: give one, and tap the number to see who did.
  import { bumpsOn, giveBump, type Bump } from '../lib/bumps.ts';
  import type { Target } from '../lib/social.ts';
  import Icon from './Icon.svelte';

  let { target, mine, myId, names = false, onerror }: {
    target: Target; /** On my own things I only see them. */ mine: boolean; myId: string;
    /** Start with the names open. */ names?: boolean; onerror: (message: string) => void;
  } = $props();
  let list = $state<Bump[] | null>(null);
  // svelte-ignore state_referenced_locally
  let open = $state(names);
  let busy = $state(false);
  const FEW = 5;
  let all = $state(false);
  const shown = $derived(all || (list?.length ?? 0) <= FEW + 1 ? list ?? [] : list!.slice(0, FEW));
  const given = $derived(!!list?.some((b) => b.user_id === myId));

  const key = $derived(JSON.stringify(target));
  $effect(() => {
    const now = key;
    bumpsOn(JSON.parse(now)).then((b) => { if (now === key) list = b; }, () => {});
  });

  // Shown at once, and taken back if it didn't reach the server.
  async function tap() {
    if (!list || busy) return;
    const before = list;
    const give = !given;
    busy = true;
    onerror('');
    list = give ? [...before, { user_id: myId, name: 'You' }] : before.filter((b) => b.user_id !== myId);
    try {
      await giveBump(target, give);
    } catch (e) {
      list = before;
      onerror((e as Error).message.includes('row-level security') ? 'You can’t give a fist bump here any more.' : 'That didn’t work. Are you online?');
    }
    busy = false;
  }
</script>

{#if list && (!mine || list.length)}
  <span class="bump">
    {#if mine}<span class="fist" class:on={list.length > 0}><Icon name="fist-bump" size={26} /></span>
    {:else}<button class="fist" class:on={given} aria-label="Fist bump" title="Fist bump" aria-pressed={given} onclick={tap}><Icon name="fist-bump" size={26} /></button>{/if}
    {#if list.length}<button class="link n" aria-expanded={open} aria-label={`${list.length} fist bump${list.length > 1 ? 's' : ''}: see who`} onclick={() => (open = !open)}>{list.length}</button>{/if}
  </span>
  {#if open && list.length}
    <div class="who" role="group" aria-label="Fist bumps from">
      <span class="muted">Fist bump{list.length > 1 ? 's' : ''} from</span>
      {#each shown as b (b.user_id)}{#if b.user_id === myId}<span>You</span>{:else}<button class="link" onclick={() => (location.hash = `/person/${b.user_id}`)}>{b.name}</button>{/if}{/each}
      {#if shown.length < list.length}<button class="link" onclick={() => (all = true)}>and {list.length - shown.length} more</button>{/if}
    </div>
  {/if}
{/if}

<style>
  .bump { display: inline-flex; align-items: center; }
  .fist { display: grid; place-items: center; background: none; padding: 0 6px; min-height: 44px; color: var(--muted); }
  .fist.on { color: var(--text); }
  .fist.on :global(svg) { fill: var(--gold); }
  .n { min-width: 32px; min-height: 44px; padding: 0 8px 0 2px; color: var(--text); text-align: left; }
  .who { order: 1; flex-basis: 100%; display: flex; flex-wrap: wrap; gap: 0 10px; font-size: 14px; font-weight: 600; align-items: center; min-height: 36px; }
  .who .muted { font-weight: 400; font-size: 14px; }
  .who button { color: var(--text); font-weight: 600; padding: 0; min-height: 36px; }
</style>
