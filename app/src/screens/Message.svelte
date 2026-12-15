<script lang="ts">
  // "Share your thoughts": goes to the owner by email from the server, no email app needed.
  import { sendMessage, TOPICS, type Topic } from '../lib/reports.ts';

  let topic = $state<Topic | null>(null);
  let body = $state('');
  let busy = $state(false);
  let error = $state('');
  let sent = $state(false);

  async function send(e: Event) {
    e.preventDefault();
    if (!body.trim() || busy) return;
    busy = true;
    error = '';
    try {
      await sendMessage(topic, body);
      topic = null; body = '';
      sent = true;
    } catch (err) {
      error = (err as Error).message;
    }
    busy = false;
  }
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>Share your thoughts</h1>

{#if sent}
  <div class="card" role="status">
    <strong>Thanks, it’s sent.</strong>
    <p>Asya reads everything and does her best to answer each one.</p>
    <button class="link" onclick={() => (sent = false)}>Send another message</button>
  </div>
{:else}
  <form onsubmit={send}>
    <p class="q" id="topic">What’s it about?</p>
    <div class="chips four" role="group" aria-labelledby="topic">
      {#each Object.entries(TOPICS) as [k, label]}<button type="button" class:on={topic === k} aria-pressed={topic === k} onclick={() => (topic = topic === k ? null : k as Topic)}>{label}</button>{/each}
    </div>
    <label for="body">Your message</label>
    <textarea id="body" rows="6" maxlength="4000" required bind:value={body}></textarea>
    <p class="muted small">Asya gets it by email with your name and email address, so she can write back.</p>
    <p><button class="primary wide" disabled={busy || !body.trim()}>{busy ? 'Sending…' : 'Send'}</button></p>
    {#if error}<p class="error">{error}</p>{/if}
  </form>
  <p class="muted small">Something not working? <a href="#/report">Report a problem</a> instead: it asks what’s needed to fix it.</p>
{/if}

<style>
  label, .q { display: block; font-weight: 500; font-size: 15px; color: var(--text); margin: 18px 0 8px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips button { min-height: 40px; padding: 8px 14px; border-radius: 20px; font-weight: 400; font-size: 14px; }
  .four { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .chips.four button { padding: 8px 4px; font-size: 13px; white-space: nowrap; }
  .chips button.on { background: var(--text); color: #fff; }
  .small { font-size: 13px; }
  .card p { margin: 4px 0; }
</style>
