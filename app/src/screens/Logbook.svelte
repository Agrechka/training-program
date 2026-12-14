<script lang="ts" module>
  // Coming back from a block, the calendar is where I left it.
  const now = new Date();
  let at = { year: now.getFullYear(), month: now.getMonth(), day: '' };
</script>

<script lang="ts">
  import { onMount } from 'svelte';
  import { CLIMBING_LABEL, THEME_LABEL } from 'coach-core';
  import { DAYS, me } from '../lib/data.svelte.ts';
  import { dayOf, longDay, monthDays } from '../lib/dates.ts';
  import { month as loadMonth, programs, type Entry, type PastProgram } from '../lib/logbook.ts';
  import { lookOf } from '../lib/look.ts';
  import type { Achievement } from '../lib/social.ts';
  import Achieved from './Achieved.svelte';
  import ExportButton from './ExportButton.svelte';
  import Icon from './Icon.svelte';
  import LogEntry from './LogEntry.svelte';
  import Nav from './Nav.svelte';

  let { tab }: { tab: 'calendar' | 'programs' } = $props();
  let myId = $state('');
  let year = $state(at.year);
  let month = $state(at.month);
  let day = $state('');
  let entries = $state<Entry[]>([]);
  let sends = $state<Achievement[]>([]);
  let past = $state<PastProgram[] | null>(null);
  let loaded = $state(false);
  let error = $state('');
  const today = dayOf(new Date());

  onMount(async () => {
    try {
      myId = await me();
      if (tab === 'programs') past = await programs();
      else await show(at.year, at.month, at.day);
    } catch (e) {
      error = (e as Error).message;
    }
  });

  let run = 0;
  async function show(y: number, m: number, d = '') {
    const n = ++run;
    const first = new Date(y, m, 1);
    year = first.getFullYear();
    month = first.getMonth();
    loaded = false;
    error = '';
    try {
      const r = await loadMonth(year, month);
      if (n !== run) return; // already on another month
      entries = r.entries;
      sends = r.achievements;
      // The chosen day, else today, else the last day with something.
      const days = [...entries.map((e) => dayOf(e.log!.logged_at)), ...sends.map((a) => a.date)].sort();
      day = d || (days.includes(today) ? today : days.at(-1) ?? '');
      at = { year, month, day };
      loaded = true;
    } catch (e) {
      if (n === run) error = (e as Error).message;
    }
  }
  const pick = (d: string) => { day = d; at = { year, month, day }; };

  const of = (d: string) => entries.filter((e) => dayOf(e.log!.logged_at) === d);
  const sent = (d: string) => sends.filter((a) => a.date === d);
  const colors = (d: string) => [...new Set(of(d).map((e) => lookOf({ ...e.exercise, type: e.type, ...e.exercise.library }).color))];
  const about = (d: string) => [longDay(d), of(d).length ? `${of(d).length} logged` : '', sent(d).length ? 'achievement' : ''].filter(Boolean).join(', ');
</script>

<Nav current="logbook" />
<h1>LogBook</h1>
<div class="tabs">
  <button class:on={tab === 'calendar'} onclick={() => (location.hash = '/logbook')}>Calendar</button>
  <button class:on={tab === 'programs'} onclick={() => (location.hash = '/logbook/programs')}>Training programs</button>
</div>

{#if tab === 'calendar'}
  <div class="spread">
    <button class="icon" aria-label="Previous month" onclick={() => show(year, month - 1)}><Icon name="chevron-left" /></button>
    <strong aria-live="polite">{new Date(year, month, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong>
    <button class="icon next" aria-label="Next month" disabled={new Date(year, month + 1, 1) > new Date()} onclick={() => show(year, month + 1)}><Icon name="chevron-left" /></button>
  </div>
  <div class="grid" aria-hidden="true">{#each DAYS as d}<span class="dow">{d[0]}</span>{/each}</div>
  <div class="grid" class:wait={!loaded}>
    {#each monthDays(year, month) as d}
      {#if d}
        <button class="day" class:on={d === day} class:today={d === today} aria-pressed={d === day} aria-label={about(d)} disabled={d > today} onclick={() => pick(d)}>
          {Number(d.slice(8))}
          <span class="marks">{#if loaded}{#if sent(d).length}<Icon name="trophy" size={12} />{/if}{#each colors(d) as c}<i style={`background:var(--${c})`}></i>{/each}{/if}</span>
        </button>
      {:else}<span></span>{/if}
    {/each}
  </div>
  {#if loaded}
    {#if day}
      <h2>{longDay(day)}</h2>
      {#each sent(day) as a (a.id)}<Achieved {a} {myId} ondeleted={() => (sends = sends.filter((s) => s.id !== a.id))} />{/each}
      {#each of(day) as entry (entry.item_id)}<LogEntry {entry} {myId} where />{/each}
      {#if !sent(day).length && !of(day).length}<p class="muted">Nothing logged this day.</p>{/if}
    {:else}
      <p class="muted">Nothing logged this month.</p>
    {/if}
  {/if}
{:else if past}
  {#each past as p (p.id)}
    <div class="card">
      <div class="spread"><strong>{p.name}</strong><span class="muted">{p.status === 'active' ? 'now' : 'ended'}</span></div>
      <p class="muted">{CLIMBING_LABEL[p.climbing]} · Goal: {p.goal}</p>
      {#each p.blocks as b (b.id)}
        <button class="block" onclick={() => (location.hash = `/logbook/block/${b.id}`)}>
          <span>{THEME_LABEL[b.theme]}</span>
          <span class="muted">{b.status === 'active' ? 'now' : new Date(`${b.start_date}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
        </button>
      {:else}<p class="muted">No blocks yet.</p>{/each}
      {#if p.blocks.length}<ExportButton load={() => p} />{/if}
    </div>
  {:else}
    <p class="muted">No training programs yet.</p>
  {/each}
{/if}
{#if error}<p class="error">{error}</p>{:else if tab === 'programs' && !past}<p class="muted">Loading…</p>{/if}

<style>
  .tabs { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 12px; }
  .tabs button { flex: 1; background: none; color: var(--muted); padding: 8px; font-size: 14px; }
  .tabs button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .next :global(svg) { transform: rotate(180deg); }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
  .grid.wait { opacity: 0.5; }
  .dow { text-align: center; font-size: 12px; color: var(--muted); padding: 4px 0; }
  .day { background: none; padding: 6px 0 4px; min-height: 48px; display: flex; flex-direction: column; align-items: center; gap: 3px; font-weight: 400; font-size: 14px; border-radius: 12px; }
  .day.today { font-weight: 600; background: var(--field); }
  .day.on { box-shadow: 0 0 0 2px var(--text); }
  .marks { display: flex; gap: 3px; align-items: center; height: 12px; }
  .marks i { width: 7px; height: 7px; border-radius: 50%; }
  .block { display: flex; justify-content: space-between; align-items: center; width: 100%; margin-top: 8px; font-weight: 400; }
</style>
