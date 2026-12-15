<script lang="ts">
  // The founder's list of reported problems: read them, answer, and say how far each one is.
  import { onMount } from 'svelte';
  import { when } from '../lib/dates.ts';
  import { allReports, answer, isFounder, OFTEN, PAGE, PLACES, shotUrls, STATUS, type Report, type Status } from '../lib/reports.ts';

  let allowed = $state<boolean | null>(null);
  let list = $state<Report[]>([]);
  let urls = $state<Record<string, string[]>>({});
  let drafts = $state<Record<string, { status: Status; reply: string; saved: boolean }>>({});
  let more = $state(false);
  let busy = $state(false);
  let error = $state('');

  async function load() {
    busy = true;
    try {
      const page = await allReports(list.length);
      list = [...list, ...page];
      more = page.length === PAGE;
      for (const r of page) {
        drafts[r.id] = { status: r.status, reply: r.reply ?? '', saved: false };
        urls[r.id] = await shotUrls(r.screenshots);
      }
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
  onMount(async () => {
    allowed = await isFounder().catch(() => false);
    if (allowed) await load();
  });

  async function save(r: Report) {
    const d = drafts[r.id];
    error = '';
    try {
      await answer(r.id, d.status, d.reply);
      r.status = d.status;
      r.reply = d.reply.trim() || null;
      d.saved = true;
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>Reported problems</h1>
{#if allowed === false}
  <p class="muted">Only the owner of GetStrong sees this page.</p>
{:else}
  {#each list as r (r.id)}
    {@const d = drafts[r.id]}
    <div class="card" class:new={r.status === 'new'}>
      <div class="top"><button class="link who" onclick={() => (location.hash = `/person/${r.user_id}`)}>{r.name}</button><span class="muted">{when(r.created_at)}</span></div>
      <p class="what">{r.what}</p>
      <dl>
        {#if r.place}<dt>Where</dt><dd>{PLACES[r.place]}</dd>{/if}
        {#if r.expected}<dt>Expected</dt><dd>{r.expected}</dd>{/if}
        {#if r.how_often}<dt>Again?</dt><dd>{OFTEN[r.how_often]}</dd>{/if}
      </dl>
      {#if urls[r.id]?.length}<div class="shots">{#each urls[r.id] as u, i}<a href={u} target="_blank" rel="noopener"><img src={u} alt={`Screenshot ${i + 1}`} /></a>{/each}</div>{/if}
      <details class="muted"><summary>Phone and app</summary>
        <p>Version {r.app_version} · {r.screen}<br />{r.device}</p>
        {#if r.errors.length}<p>Errors:</p><ul>{#each r.errors as e}<li>{e}</li>{/each}</ul>{:else}<p>No errors noticed.</p>{/if}
      </details>
      {#if d}
        <label for={`st-${r.id}`}>Status</label>
        <select id={`st-${r.id}`} bind:value={d.status} onchange={() => (d.saved = false)}>{#each Object.entries(STATUS) as [k, label]}<option value={k}>{k === 'new' ? 'New' : label}</option>{/each}</select>
        <label for={`re-${r.id}`}>Answer <span class="muted">(they see it under “Your reports”)</span></label>
        <textarea id={`re-${r.id}`} rows="2" maxlength="4000" bind:value={d.reply} oninput={() => (d.saved = false)}></textarea>
        <p class="row"><button onclick={() => save(r)}>Save</button>{#if d.saved}<span class="muted">Saved</span>{/if}</p>
      {/if}
    </div>
  {:else}
    {#if !busy}<p class="muted">No problems reported yet.</p>{/if}
  {/each}
  {#if error}<p class="error">{error}</p>{/if}
  {#if busy}<p class="muted">Loading…</p>{:else if more}<button class="wide" onclick={load}>Show older</button>{/if}
{/if}

<style>
  .new { background: #fffaec; }
  .top { display: flex; justify-content: space-between; align-items: center; }
  .who { padding: 0; color: var(--text); font-weight: 600; font-size: 15px; }
  .what { white-space: pre-wrap; overflow-wrap: anywhere; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; margin: 6px 0; font-size: 14px; }
  dt { color: var(--muted); }
  dd { margin: 0; overflow-wrap: anywhere; }
  .shots { display: flex; gap: 8px; margin: 6px 0; }
  .shots img { width: 84px; height: 84px; object-fit: cover; border-radius: 10px; display: block; }
  details p, details ul { overflow-wrap: anywhere; }
  label { display: block; font-weight: 500; margin: 12px 0 4px; }
  .row { align-items: center; gap: 12px; }
</style>
