<script lang="ts">
  // "Report a problem": a few questions, instead of an email. The answers go to the founder.
  import { onMount } from 'svelte';
  import { when } from '../lib/dates.ts';
  import { myReports, OFTEN, PLACES, sendReport, STATUS, VERSION, type Often, type Place, type Report } from '../lib/reports.ts';

  let what = $state('');
  let place = $state<Place | null>(null);
  let expected = $state('');
  let often = $state<Often | null>(null);
  let photos = $state<{ file: File; url: string }[]>([]);
  let busy = $state(false);
  let error = $state('');
  let sent = $state(false);
  let mine = $state<Report[]>([]);

  onMount(async () => { mine = await myReports().catch(() => []); });

  function add(e: Event) {
    const input = e.target as HTMLInputElement;
    error = '';
    for (const file of input.files ?? []) if (photos.length < 3) photos = [...photos, { file, url: URL.createObjectURL(file) }];
    input.value = '';
  }
  function drop(i: number) {
    URL.revokeObjectURL(photos[i].url);
    error = '';
    photos = photos.filter((_, j) => j !== i);
  }

  async function send(e: Event) {
    e.preventDefault();
    if (!what.trim() || busy) return;
    busy = true;
    error = '';
    try {
      await sendReport({ what, place, expected, how_often: often }, photos.map((p) => p.file));
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      what = ''; place = null; expected = ''; often = null; photos = [];
      sent = true;
      scrollTo(0, 0);
      mine = await myReports().catch(() => mine);
    } catch (err) {
      const m = (err as Error).message;
      error = m.includes('10 reports') || m.includes('image') ? m : 'It wasn’t sent. Are you online? Your answers are still here.';
    }
    busy = false;
  }
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>Report a problem</h1>

{#if sent}
  <div class="card thanks" role="status">
    <strong>Thanks, it’s sent.</strong>
    <p>Asya will look at it. You’ll find the answer below, under “Your reports”.</p>
    <button class="link" onclick={() => (sent = false)}>Report something else</button>
  </div>
{:else}
  <form onsubmit={send}>
    <label for="what">What went wrong?</label>
    <textarea id="what" rows="4" maxlength="4000" required bind:value={what} placeholder="e.g. The weight I typed didn’t save"></textarea>

    <p class="q" id="where">Where in the app?</p>
    <div class="chips" role="group" aria-labelledby="where">
      {#each Object.entries(PLACES) as [k, label]}<button type="button" class:on={place === k} aria-pressed={place === k} onclick={() => (place = place === k ? null : k as Place)}>{label}</button>{/each}
    </div>

    <label for="expected">What did you expect instead? <span class="muted">(optional)</span></label>
    <textarea id="expected" rows="2" maxlength="4000" bind:value={expected}></textarea>

    <p class="q" id="often">Does it happen again if you try?</p>
    <div class="chips" role="group" aria-labelledby="often">
      {#each Object.entries(OFTEN) as [k, label]}<button type="button" class:on={often === k} aria-pressed={often === k} onclick={() => (often = often === k ? null : k as Often)}>{label}</button>{/each}
    </div>

    <p class="q">Screenshots <span class="muted">(optional, up to 3)</span></p>
    <div class="shots">
      {#each photos as p, i (p.url)}
        <span class="shot"><img src={p.url} alt={`Screenshot ${i + 1}`} /><button type="button" class="x" aria-label={`Remove screenshot ${i + 1}`} onclick={() => drop(i)}>✕</button></span>
      {/each}
      {#if photos.length < 3}<label class="addshot">+ Add<input type="file" accept="image/*" multiple onchange={add} aria-label="Add a screenshot" /></label>{/if}
    </div>

    <details class="muted">
      <summary>Also sent, to help find the problem</summary>
      <p>The app version ({VERSION}), your phone or browser, the screen size, and the last error messages the app noticed, if any. Only Asya sees your report and screenshots.</p>
    </details>

    <p><button class="primary wide" disabled={busy || !what.trim()}>{busy ? 'Sending…' : 'Send'}</button></p>
    {#if error}<p class="error">{error}</p>{/if}
  </form>
{/if}

{#if mine.length}
  <h2>Your reports</h2>
  {#each mine as r (r.id)}
    <div class="card">
      <div class="top"><span class="muted">{when(r.created_at)}</span><span class="status {r.status}">{STATUS[r.status]}</span></div>
      <p class="what">{r.what}</p>
      {#if r.reply}<p class="reply"><strong>Asya:</strong> {r.reply}</p>{/if}
    </div>
  {/each}
{/if}

<style>
  label, .q { display: block; font-weight: 500; font-size: 15px; color: var(--text); margin: 18px 0 8px; }
  .q .muted, label .muted { font-weight: 400; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips button { min-height: 40px; padding: 8px 14px; border-radius: 20px; font-weight: 400; font-size: 14px; }
  .chips button.on { background: var(--text); color: #fff; }
  .shots { display: flex; gap: 10px; flex-wrap: wrap; }
  .shot { position: relative; }
  .shot img { width: 84px; height: 84px; object-fit: cover; border-radius: 12px; display: block; }
  .x { position: absolute; top: -8px; right: -8px; min-height: 0; width: 28px; height: 28px; padding: 0; border-radius: 14px; background: var(--text); color: #fff; font-size: 13px; }
  .addshot { color: var(--muted); font-size: 14px; display: grid; place-items: center; width: 84px; height: 84px; margin: 0; border-radius: 12px; background: var(--field); font-weight: 500; cursor: pointer; }
  .addshot input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  details { margin: 16px 0 4px; }
  summary { cursor: pointer; }
  .thanks p { margin: 4px 0; }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .what { white-space: pre-wrap; overflow-wrap: anywhere; }
  .reply { background: var(--field); border-radius: 12px; padding: 8px 12px; white-space: pre-wrap; }
  .status { font-size: 12px; padding: 2px 10px; border-radius: 10px; background: var(--field); }
  .status.fixed { background: var(--green); }
  .status.looking { background: var(--yellow); }
</style>
