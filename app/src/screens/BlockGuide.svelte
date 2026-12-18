<script lang="ts">
  import { tap } from '../lib/taps.ts';
  // The "i" next to a block: what it is for and how to plan its weeks.
  import { AIM, DELOAD_TEXT, GUIDE, progression, THEME_LABEL, type Theme } from 'coach-core';
  import Icon from './Icon.svelte';

  // deload: the week after the block's training weeks, with its own few words.
  let { theme, deload = false }: { theme: Theme; deload?: boolean } = $props();
  let dialog: HTMLDialogElement;
  const g = $derived(GUIDE[theme]);
</script>

<button class="icon info" aria-label={deload ? 'About the deload week' : `About the ${THEME_LABEL[theme].toLowerCase()} block`} title="About this block" onclick={() => { tap('info_block'); dialog.showModal(); dialog.scrollTop = 0; }}><Icon name="info-circle" size={20} /></button>
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions (Escape closes it too) -->
<dialog bind:this={dialog} aria-labelledby={`guide-${theme}`} onclick={(e) => { if (e.target === dialog) dialog.close(); }}>
  <div class="in">
    <div class="spread"><h1 id={`guide-${theme}`}>{deload ? 'Deload week' : `${THEME_LABEL[theme]} block`}</h1><button class="icon" aria-label="Close" onclick={() => dialog.close()}>✕</button></div>
    {#if deload}
    <p>{DELOAD_TEXT}</p>
    {:else}
    <p>{g.aim}</p>
    <h2>Plan your week</h2>
    <ul>{#each g.plan as p}<li>{p}</li>{/each}</ul>
    {#if g.example.length}<h2>Example with 3 climbing days</h2>{/if}
    <dl>{#each g.example as [day, what]}<div><dt>{day.slice(0, 3)}</dt><dd>{what}</dd></div>{/each}</dl>
    <h2>How it should feel</h2>
    <p>{g.feel}</p>
    <h2>Avoid</h2>
    <p>{g.avoid}</p>
    <h2>What changes each week</h2>
    <p class="muted">What the app suggests next, from the RPE you log. You can change it.</p>
    <p class="muted">Aim in hangs and weighted pull-ups: RPE {AIM[theme].from === AIM[theme].to ? AIM[theme].from : `${AIM[theme].from}–${AIM[theme].to}`}.</p>
    <table>
      <thead><tr><th>You log</th><th>Strength</th><th>{theme === 'strength' ? 'Hangs, weighted pull-ups' : 'Hangs'}</th></tr></thead>
      <tbody>{#each progression(theme) as r}<tr><td>{r.when}</td><td>{r.lifts}</td><td>{r.hangs}</td></tr>{/each}</tbody>
    </table>
    <h2>When to move on</h2>
    <p>{g.next}</p>
    {/if}
  </div>
</dialog>

<style>
  .info { color: inherit; }
  dialog { border: 0; padding: 0; width: min(528px, calc(100vw - 24px)); max-height: 86vh; border-radius: 22px; color: var(--text); background: var(--card); overflow-y: auto; overscroll-behavior: contain; font-weight: 400; text-align: left; }
  dialog::backdrop { background: rgb(23 24 28 / 0.45); }
  .in { padding: 14px 18px 24px; font-size: 15px; }
  .in h1 { font-size: 20px; margin: 0; color: var(--text); }
  h2 { font-size: 15px; margin: 20px 0 6px; }
  ul { margin: 0; padding-left: 18px; display: grid; gap: 6px; }
  dl { margin: 0; display: grid; gap: 4px; }
  dl div { display: flex; gap: 12px; }
  dt { width: 36px; flex: none; color: var(--muted); }
  dd { margin: 0; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-weight: 400; color: var(--muted); }
  th, td { padding: 6px 4px; border-bottom: 1px solid var(--line); }
</style>
