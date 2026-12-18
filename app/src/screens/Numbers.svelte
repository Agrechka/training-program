<script lang="ts">
  // The owner's Numbers: how the app is used, live, without her own accounts (decision 2026-12-18-owner-numbers).
  import { onMount } from 'svelte';
  import { isFounder } from '../lib/reports.ts';
  import { ownerNumbers, tapLabel, type Numbers } from '../lib/numbers.ts';

  let allowed = $state<boolean | null>(null);
  let n = $state<Numbers | null>(null);
  let error = $state('');
  let picked = $state<number | null>(null); // the day tapped in the chart

  onMount(async () => {
    allowed = await isFounder().catch(() => false);
    if (!allowed) return;
    try { n = await ownerNumbers(30); } catch (e) { error = (e as Error).message; }
  });

  const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : '—');
  const short = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const long = (day: string) => new Date(`${day}T12:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const t = $derived(n?.totals);
  const funnel = $derived(t ? [
    ['Invited', t.invited], ['Signed up', t.signed_up], ['Made a training program', t.with_program],
    ['Started a block', t.with_block], ['Logged a session', t.loggers],
  ] as [string, number][] : []);
  const peak = $derived(Math.max(1, ...(n?.days ?? []).map((d) => d.opened)));
  const buttons = $derived((n?.taps ?? []).filter((x) => !x.name.startsWith('screen:')));
  const screens = $derived((n?.taps ?? []).filter((x) => x.name.startsWith('screen:')));
  const day = $derived(n && picked !== null ? n.days[picked] : null);
</script>

<button class="link" onclick={() => (location.hash = '/profile')}>‹ Back</button>
<h1>Numbers</h1>
{#if allowed === false}
  <p class="muted">Only the owner sees this page.</p>
{:else if error}
  <p class="error" role="alert">{error}</p>
{:else if !n || !t}
  <p class="muted">Loading…</p>
{:else}
  <p class="muted">Live, without your {n.left_out === 1 ? 'account' : `${n.left_out} accounts`}.</p>

  <div class="tiles">
    <div class="tile"><span class="big">{t.invited}</span>invited</div>
    <div class="tile"><span class="big">{t.signed_up}</span>signed up · {pct(t.signed_up, t.invited)}</div>
    <div class="tile"><span class="big">{t.active_today}</span>opened today</div>
    <div class="tile"><span class="big">{t.active_7d}</span>opened this week</div>
  </div>

  <h2>From invitation to training</h2>
  <div class="funnel">
    {#each funnel as [label, v]}
      <div class="step"><span>{label}</span><span class="bar"><i style="width:{(100 * v) / Math.max(1, ...funnel.map((f) => f[1]))}%"></i></span><strong>{v}</strong></div>
    {/each}
  </div>

  <h2>Each day</h2>
  <p class="muted">Opened the app · dark: did something. Tap a day.</p>
  <div class="days" role="group" aria-label="People each day">
    {#each n.days as d, i}
      <button class="col" class:on={picked === i} aria-label={`${long(d.day)}: ${d.opened} opened, ${d.acted} did something`} aria-pressed={picked === i}
        onclick={() => (picked = picked === i ? null : i)}>
        <span class="open" style="height:{(100 * d.opened) / peak}%"><span class="did" style="height:{d.opened ? (100 * Math.min(d.acted, d.opened)) / d.opened : 0}%"></span></span>
      </button>
    {/each}
  </div>
  <div class="spread muted small"><span>{short(n.days[0].day)}</span><span>Today</span></div>
  <p class="detail" aria-live="polite">{#if day}{long(day.day)}: {day.opened} opened, {day.acted} did something, {day.logs} {day.logs === 1 ? 'session' : 'sessions'} logged{day.signups ? `, ${day.signups} signed up` : ''}{:else}&nbsp;{/if}</p>

  <h2>Training and friends</h2>
  <dl class="list">
    <dt>Sessions logged</dt><dd>{t.logs_done}{t.logs_skipped ? ` · ${t.logs_skipped} skipped` : ''}</dd>
    <dt>Weeks finished</dt><dd>{t.weeks_finished}</dd>
    <dt>Sends logged</dt><dd>{t.achievements}</dd>
    <dt>Friends with you</dt><dd>{t.friends_with_you}</dd>
    <dt>Friendships between them</dt><dd>{t.friendships}</dd>
    <dt>Fist bumps</dt><dd>{t.fist_bumps}</dd>
    <dt>Comments</dt><dd>{t.comments}</dd>
    <dt>Messages to you</dt><dd>{t.messages}</dd>
    <dt>Problems reported</dt><dd>{t.reports}</dd>
  </dl>

  <h2>Buttons</h2>
  {#if buttons.length}
    <p class="muted">Taps · people · this week</p>
    <dl class="list">{#each buttons as b}<dt>{tapLabel(b.name)}</dt><dd>{b.taps} <span class="muted">· {b.people} {b.people === 1 ? 'person' : 'people'} · {b.taps_7d} this week</span></dd>{/each}</dl>
  {:else}<p class="muted">No taps counted yet.</p>{/if}

  <h2>Screens opened</h2>
  {#if screens.length}
    <dl class="list">{#each screens as s}<dt>{tapLabel(s.name)}</dt><dd>{s.taps} <span class="muted">· {s.people} {s.people === 1 ? 'person' : 'people'}</span></dd>{/each}</dl>
  {:else}<p class="muted">No screens counted yet.</p>{/if}
{/if}

<style>
  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0 6px; }
  .tile { background: var(--card); box-shadow: var(--shadow); border-radius: var(--radius); padding: 12px 14px; font-size: 13px; color: var(--muted); }
  .big { display: block; font-size: 30px; font-weight: 600; line-height: 1.15; color: var(--text); font-variant-numeric: tabular-nums; }
  .funnel { display: grid; grid-template-columns: auto 1fr 3.5em; align-items: center; gap: 8px 10px; font-size: 14px; }
  .step { display: contents; }
  .step span:first-child { white-space: nowrap; }
  .step strong { text-align: right; font-variant-numeric: tabular-nums; }
  .bar { height: 10px; background: var(--field); border-radius: 5px; overflow: hidden; }
  .bar i { display: block; height: 100%; background: var(--text); border-radius: 5px; }
  .days { display: flex; align-items: flex-end; gap: 2px; height: 96px; margin-top: 8px; }
  .col { all: unset; box-sizing: border-box; flex: 1; height: 100%; display: flex; align-items: flex-end; cursor: pointer; border-radius: 3px; }
  .col:focus-visible { outline: 2px solid var(--text); outline-offset: 2px; }
  .col.on { background: var(--field); }
  .open { display: flex; align-items: flex-end; width: 100%; min-height: 2px; background: var(--gray); border-radius: 3px 3px 0 0; }
  .did { display: block; width: 100%; background: var(--text); border-radius: 3px 3px 0 0; }
  .spread { display: flex; justify-content: space-between; margin-top: 4px; }
  .small { font-size: 12px; }
  .detail { font-size: 13px; min-height: 1.45em; margin: 6px 0 0; }
  .list { display: grid; grid-template-columns: 1fr auto; gap: 8px 12px; margin: 0; font-size: 14px; }
  .list dt { margin: 0; }
  .list dd { margin: 0; text-align: right; font-variant-numeric: tabular-nums; }
</style>
