<script lang="ts">
  import { addComment, deleteComment, type Comment, type Target } from '../lib/social.ts';

  import FistBump from './FistBump.svelte';
  import Icon from './Icon.svelte';

  // comments may be undefined until the parent has loaded them.
  let { target, ownerId, myId, comments = $bindable(), names = false }: {
    target: Target; ownerId: string; myId: string; comments?: Comment[]; /** Say who gave a fist bump without a tap. */ names?: boolean;
  } = $props();
  const list = $derived(comments ?? []);

  /** Long conversations start with the latest ones. */
  const LAST = 3;
  let all = $state(false);
  const shown = $derived(all ? list : list.slice(-LAST));

  let open = $state(false);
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

  async function remove(id: string) {
    await deleteComment(id);
    comments = list.filter((c) => c.id !== id);
  }
</script>

<div class="comments">
  <div class="react">
    <FistBump {target} mine={ownerId === myId} {myId} {names} onerror={(m) => (error = m)} />
    {#if !open}<button class="link cta" onclick={() => (open = true)}><Icon name="message-circle" size={18} /> Comment</button>{/if}
  </div>
  {#if shown.length < list.length}<button class="link" onclick={() => (all = true)}>Show {list.length - shown.length} earlier</button>{/if}
  {#each shown as c (c.id)}
    <div class="c">
      {#if c.author_id === myId}<strong>{c.author_name}</strong>{:else}<button class="link by" onclick={() => (location.hash = `/person/${c.author_id}`)}>{c.author_name}</button>{/if} {c.body}
      {#if c.author_id === myId || ownerId === myId}
        <button class="link" onclick={() => remove(c.id)} aria-label="Delete comment">✕</button>
      {/if}
    </div>
  {/each}
  {#if open}
    <form onsubmit={send} class="row">
      <input style="flex:1" maxlength="1000" placeholder="Write a comment" bind:value={body} aria-label="Comment" />
      <button class="primary" disabled={busy || !body.trim()}>Send</button>
    </form>
  {/if}
  {#if error}<p class="error">{error}</p>{/if}
</div>

<style>
  .react { display: flex; flex-wrap: wrap; align-items: center; gap: 0 10px; }
  .cta { display: inline-flex; gap: 6px; align-items: center; }
  .comments { margin-top: 8px; border-top: 1px solid var(--line); padding-top: 6px; }
  .by { color: var(--text); font-weight: 600; padding: 0; text-align: left; }
  .c { font-size: 14px; margin: 4px 0; }
</style>
