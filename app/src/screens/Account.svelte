<script lang="ts">
  import { deleteMyAccount, downloadMyData } from '../lib/account.ts';
  import { tap } from '../lib/taps.ts';
  import { supabase } from '../lib/data.svelte.ts';
  import Icon from './Icon.svelte';

  let busy = $state<'' | 'download' | 'delete'>('');
  let deleting = $state(false);
  let typed = $state('');
  let error = $state('');
  const sure = $derived(typed.trim().toUpperCase() === 'DELETE');

  async function run(what: 'download' | 'delete', f: () => Promise<void>) {
    busy = what;
    error = '';
    try {
      await f();
    } catch (e) {
      const msg = (e as Error).message;
      error = /fetch|network|load failed/i.test(msg) ? 'No connection. Try again when you’re online.' : msg;
    }
    busy = '';
  }
  async function logout() {
    localStorage.clear();
    await supabase.auth.signOut();
  }
</script>

<h2>Account</h2>
<div class="list">
  <button class="line" disabled={!!busy} onclick={() => { tap('download_data'); run('download', downloadMyData); }}><Icon name="download" size={18} /> {busy === 'download' ? 'Preparing your file…' : 'Download my data'}</button>
  <p class="muted">A zip file with your training log as an Excel file, your photos, and everything else the app stores about you.</p>
  <button onclick={logout}>Log out</button>
</div>

<section aria-label="Delete my account">
  {#if deleting}
    <p><strong>This can’t be undone.</strong> It deletes your profile, training programs, logs, achievements, exercises, photos, friends, and the comments you wrote. To come back, you’d need a new invitation.</p>
    <p>You may want to download your data first.</p>
    <label for="sure">Type DELETE to confirm</label>
    <input id="sure" autocomplete="off" autocapitalize="characters" bind:value={typed} />
    <div class="row">
      <button class="red" disabled={!sure || !!busy} onclick={() => run('delete', deleteMyAccount)}>{busy === 'delete' ? 'Deleting…' : 'Delete everything'}</button>
      <button class="link" disabled={busy === 'delete'} onclick={() => { deleting = false; typed = ''; }}>Cancel</button>
    </div>
  {:else}
    <button class="red wide" onclick={() => (deleting = true)}>Delete my account</button>
  {/if}
</section>
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .list { display: grid; gap: 8px; }
  .line { display: flex; justify-content: center; align-items: center; gap: 8px; }
  section { background: #fdeeee; border-radius: 18px; padding: 14px; margin: 36px 0 12px; display: grid; gap: 10px; }
  section label { margin-bottom: -6px; }
  .red { background: #c62f2f; color: #fff; }
</style>
