<script lang="ts">
  import { addComment, deleteComment, type Comment, type Target } from '../lib/social.ts';

  import Icon from './Icon.svelte';

  // comments may be undefined until the parent has loaded them.
  let { target, ownerId, myId, comments = $bindable() }: {
    target: Target; ownerId: string; myId: string; comments?: Comment[];
  } = $props();
  const list = $derived(comments ?? []);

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
        ? 'This profile is private now, so it can’t take comments.'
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
  {#each list as c (c.id)}
    <div class="c">
      <strong>{c.author_name}</strong> {c.body}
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
    {#if error}<p class="error">{error}</p>{/if}
  {:else}
    <button class="link cta" onclick={() => (open = true)}><Icon name="message-circle" size={16} /> Comment</button>
  {/if}
</div>

<style>
  .cta { display: inline-flex; gap: 6px; align-items: center; }
  .comments { margin-top: 8px; border-top: 1px solid var(--line); padding-top: 6px; }
  .c { font-size: 14px; margin: 4px 0; }
</style>
