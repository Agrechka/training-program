<script lang="ts">
  // Fist bumps on an exercise or achievement: give one, and tap the number to see who did.
  import { bumpers, bumpsOn, giveBump, PAGE, type Bumper, type Bumps } from '../lib/bumps.ts';
  import type { Target } from '../lib/social.ts';
  import Icon from './Icon.svelte';

  let { target, mine, myId, names = false, onerror }: {
    target: Target; /** On my own things I only see them. */ mine: boolean; myId: string;
    /** Say who in one line, without a tap. */ names?: boolean; onerror: (message: string) => void;
  } = $props();
  let bumps = $state<Bumps | null>(null);
  let busy = $state(false);

  const key = $derived(JSON.stringify(target));
  $effect(() => {
    const now = key;
    bumpsOn(JSON.parse(now)).then((b) => { if (now === key) bumps = b; }, () => {});
  });

  /** "Marco, Lena and 98 others" */
  const line = $derived.by(() => {
    if (!bumps) return '';
    const who = [...(bumps.mine ? ['You'] : []), ...bumps.latest.map((b) => b.name)].slice(0, 2);
    const more = bumps.n - who.length;
    return more > 0 ? `${who.join(', ')} and ${more} other${more > 1 ? 's' : ''}` : who.join(' and ');
  });

  // Shown at once, and taken back if it didn't reach the server.
  async function tap() {
    if (!bumps || busy) return;
    const before = bumps;
    const give = !before.mine;
    busy = true;
    onerror('');
    bumps = { ...before, mine: give, n: before.n + (give ? 1 : -1) };
    try {
      await giveBump(target, give);
    } catch (e) {
      bumps = before;
      onerror((e as Error).message.includes('row-level security') ? 'You can’t give a fist bump here any more.' : 'That didn’t work. Are you online?');
    }
    busy = false;
  }

  // Everyone, in a window of its own that scrolls.
  let dialog = $state<HTMLDialogElement>();
  let list = $state<Bumper[]>([]);
  let more = $state(false);
  let loading = $state(false);
  let failed = $state(false);
  async function load() {
    loading = true;
    failed = false;
    try {
      const page = await bumpers(target, list.length);
      // Some may have moved down since the last page.
      list = [...list, ...page.filter((b) => !list.some((x) => x.user_id === b.user_id))];
      more = page.length === PAGE;
    } catch {
      failed = true;
    }
    loading = false;
  }
  function show() {
    list = [];
    more = false;
    dialog?.showModal();
    void load();
  }
  function visit(id: string) {
    dialog?.close();
    location.hash = `/person/${id}`;
  }
</script>

{#if bumps && (!mine || bumps.n)}
  <span class="bump">
    {#if mine}<span class="fist on"><Icon name="fist-bump" size={32.4} /></span>
    {:else}<button class="fist" class:on={bumps.mine} aria-label="Fist bump" title="Fist bump" aria-pressed={bumps.mine} onclick={tap}><Icon name="fist-bump" size={32.4} /></button>{/if}
    {#if bumps.n}<button class="link n" aria-label={`${bumps.n} fist bump${bumps.n > 1 ? 's' : ''}: see who`} onclick={show}>{bumps.n}</button>{/if}
  </span>
  {#if names && bumps.n}<button class="link who" onclick={show}>From <strong>{line}</strong></button>{/if}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes it too) -->
  <dialog bind:this={dialog} aria-label="Fist bumps" onclick={(e) => { if (e.target === dialog) dialog.close(); }}>
    <div class="top"><strong>{bumps.n} fist bump{bumps.n === 1 ? '' : 's'}</strong><button class="icon" aria-label="Close" onclick={() => dialog?.close()}>✕</button></div>
    <div class="list">
      {#each list as b (b.user_id)}
        {#if b.user_id === myId}<span class="person">You</span>{:else}<button class="person" onclick={() => visit(b.user_id)}>{b.name}</button>{/if}
      {/each}
      {#if loading}<p class="muted">Loading…</p>
      {:else if failed}<p class="error">That didn’t work. Are you online?</p><button onclick={load}>Try again</button>
      {:else if more}<button onclick={load}>Show more</button>{/if}
    </div>
  </dialog>
{/if}

<style>
  .bump { display: inline-flex; align-items: center; }
  .fist { display: grid; place-items: center; background: none; padding: 0 6px; min-height: 44px; color: var(--muted); }
  /* The yellow of the icons, a little darker to stand out on white. */
  .fist.on { color: #e5a51f; }
  .n { min-width: 32px; min-height: 44px; padding: 0 8px 0 2px; color: var(--text); text-align: left; }
  .who { order: 1; flex-basis: 100%; min-height: 36px; padding: 0; text-align: left; overflow-wrap: anywhere; }
  .who strong { color: var(--text); }
  dialog { border: 0; padding: 0; width: min(400px, calc(100vw - 32px)); max-height: min(70vh, 560px); border-radius: 22px; color: var(--text); background: var(--card); overflow: hidden; }
  dialog[open] { display: flex; flex-direction: column; }
  dialog::backdrop { background: rgb(23 24 28 / 0.45); }
  .top { display: flex; align-items: center; justify-content: space-between; padding: 10px 10px 10px 18px; border-bottom: 1px solid var(--line); }
  .list { overflow-y: auto; overscroll-behavior: contain; padding: 6px 18px 18px; display: grid; }
  .person { display: flex; align-items: center; min-height: 48px; padding: 0; border-radius: 0; background: none; border-bottom: 1px solid var(--line); font-weight: 500; text-align: left; overflow-wrap: anywhere; }
</style>
