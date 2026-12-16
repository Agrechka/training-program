<script lang="ts">
  import { tick } from 'svelte';
  import { addComment, deleteComment, type Comment, type Target } from '../lib/social.ts';

  import FistBump from './FistBump.svelte';
  import Icon from './Icon.svelte';
  import Avatar from './Avatar.svelte';
  import { loadPictures } from '../lib/pictures.svelte.ts';

  // comments may be undefined until the parent has loaded them.
  let { target, ownerId, myId, comments = $bindable(), names = false }: {
    target: Target; ownerId: string; myId: string; comments?: Comment[]; /** Say who gave a fist bump without a tap. */ names?: boolean;
  } = $props();
  const list = $derived(comments ?? []);
  $effect(() => { void loadPictures([myId, ...list.map((c) => c.author_id)].filter(Boolean)); });

  /** Long conversations start with the latest ones. */
  const LAST = 3;
  let all = $state(false);
  const shown = $derived(all ? list : list.slice(-LAST));

  let open = $state(false);
  let input = $state<HTMLInputElement>();
  async function write() {
    open = !open;
    await tick();
    input?.focus();
  }
  // A tap anywhere else closes it; scrolling doesn't. What was typed stays for the next time.
  let form = $state<HTMLFormElement>();
  let bubble = $state<HTMLButtonElement>();
  let outside = false;
  function down(e: PointerEvent) {
    const at = e.target as Node;
    outside = open && !form?.contains(at) && !bubble?.contains(at);
  }
  function up() {
    // A moment later: the page moves when it closes, and the tap must still land where it was meant to.
    if (outside) setTimeout(() => (open = false), 150);
    outside = false;
  }
  let body = $state('');
  let busy = $state(false);
  let error = $state('');

  async function send(e: Event) {
    e.preventDefault();
    if (!body.trim()) return;
    busy = true;
    error = '';
    try {
      comments = [...list, await addComment(target, body)];
      body = '';
    } catch (err) {
      error = (err as Error).message.includes('row-level security')
        ? 'You can’t comment here any more.'
        : (err as Error).message;
    }
    busy = false;
  }

  /** The comment whose ✕ was tapped: asks first. */
  let asking = $state('');
  async function remove(id: string) {
    busy = true;
    error = '';
    try {
      await deleteComment(id);
      comments = list.filter((c) => c.id !== id);
      asking = '';
    } catch {
      error = 'The comment wasn’t deleted. Are you online?';
    }
    busy = false;
  }
</script>

<svelte:window onpointerdown={down} onpointerup={up} onpointercancel={() => (outside = false)} />

<div class="comments">
  <div class="react">
    <FistBump {target} mine={ownerId === myId} {myId} {names} onerror={(m) => (error = m)} />
    <button bind:this={bubble} class="cta" class:on={open} aria-label="Comment" title="Comment" aria-expanded={open} onclick={write}><Icon name="comment" size={26} /></button>
  </div>
  {#if shown.length < list.length}<button class="link" onclick={() => (all = true)}>Show {list.length - shown.length} earlier</button>{/if}
  {#each shown as c (c.id)}
    <div class="c">
      <Avatar id={c.author_id} size={26} />
      <div class="text">
      {#if c.author_id === myId}<strong>{c.author_name}</strong>{:else}<button class="link by" onclick={() => (location.hash = `/person/${c.author_id}`)}>{c.author_name}</button>{/if} {c.body}
      {#if c.author_id === myId || ownerId === myId}
        <button class="link" onclick={() => (asking = asking === c.id ? '' : c.id)} aria-expanded={asking === c.id} aria-label="Delete comment">✕</button>
      {/if}
      {#if asking === c.id}
        <div class="ask" role="group" aria-label="Delete this comment?">
          <span>Delete this comment? It can’t be undone.</span>
          <button class="yes" disabled={busy} onclick={() => remove(c.id)}>Delete</button>
          <button class="link" onclick={() => (asking = '')}>Cancel</button>
        </div>
      {/if}
      </div>
    </div>
  {/each}
  {#if open}
    <form bind:this={form} onsubmit={send} class="row">
      {#if myId}<Avatar id={myId} size={26} />{/if}
      <input style="flex:1" maxlength="1000" placeholder="Write a comment" bind:value={body} bind:this={input} aria-label="Your comment" />
      <button class="primary" disabled={busy || !body.trim()}>Send</button>
    </form>
  {/if}
  {#if error}<p class="error">{error}</p>{/if}
</div>

<style>
  .react { display: flex; flex-wrap: wrap; align-items: center; gap: 0 4px; }
  .cta { display: grid; place-items: center; min-height: 44px; padding: 0 6px; background: none; color: var(--muted); }
  .cta.on { color: var(--text); }
  .comments { margin-top: 8px; border-top: 1px solid var(--line); padding-top: 6px; }
  .by { color: var(--text); font-weight: 600; padding: 0; text-align: left; }
  .ask { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; margin: 6px 0; padding: 8px 12px; border-radius: 12px; background: var(--field); }
  .ask span { flex-basis: 100%; }
  .ask button { min-height: 40px; font-size: 14px; }
  .yes { padding: 6px 14px; background: var(--warn); color: #fff; }
  .c { display: flex; align-items: flex-start; gap: 8px; font-size: 14px; margin: 6px 0; }
  .c .text { flex: 1; min-width: 0; padding-top: 3px; }
  .row { align-items: center; }
</style>
