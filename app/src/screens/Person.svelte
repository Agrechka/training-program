<script lang="ts">
  import { onMount } from 'svelte';
  import { blockLabel, formatMinutes, isDeload } from 'coach-core';
  import { DAYS } from '../lib/data.svelte.ts';
  import { dateOfDay, endedWords, firstWeekday, stateOf, weekStart } from '../lib/pace.ts';
  import { dayRange, shortDay } from '../lib/dates.ts';
  import { sessionPlace } from '../lib/order.ts';
  import { me } from '../lib/data.svelte.ts';
  import { achievementsOf, commentsFor, friendWeek, type Achievement, type Comment, type FriendWeek } from '../lib/social.ts';
  import { effort, formatTarget, performed } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import ExerciseInfo from './ExerciseInfo.svelte';
  import Comments from './Comments.svelte';
  import Danger from './Danger.svelte';
  import FriendButtons from './FriendButtons.svelte';
  import Icon from './Icon.svelte';
  import Avatar from './Avatar.svelte';
  import Mantra from './Mantra.svelte';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import { act, person, type Person } from '../lib/friends.svelte.ts';

  let { id }: { id: string } = $props();
  let who = $state<Person | null>(null);
  let week = $state<FriendWeek | null>(null);
  let achievements = $state<Achievement[]>([]);
  let comments = $state<Record<string, Comment[]>>({});
  let myId = $state('');
  let hidden = $state(false);
  let error = $state('');

  onMount(load);
  async function load() {
    error = '';
    try {
      myId = await me();
      void loadPictures([id]);
      const p = await person(id);
      who = p;
      hidden = !p?.visible;
      if (hidden) return void (week = null);
      [week, achievements] = await Promise.all([friendWeek(id), achievementsOf(id)]);
      comments = await commentsFor(week.items.map((i) => i.id), achievements.map((a) => a.id));
    } catch (e) {
      error = (e as Error).message;
    }
  }
  const run = (a: 'remove' | 'block') => async () => { await act(a, id); };

  // Their week as on their home page: what isn't planned, then the 7 days from their week's first day.
  // Every week is 7 days from week 1 (decision 2026-12-18-weeks-of-seven-days); old blocks without week_one count from their start.
  type It = FriendWeek['items'][number];
  const on = (day: number | null) => (week?.items ?? []).map((it, k) => ({ it, k })).filter(({ it }) => it.day === day)
    .sort((a, b) => (a.it.day_order ?? 999) - (b.it.day_order ?? 999) || a.k - b.k).map(({ it }) => it);
  const first = $derived(week?.program ? firstWeekday(week.program.week_one ?? week.program.start_date) : 0);
  /** Day 1 of the week shown. */
  const started = $derived(week?.program && week.weekNo ? weekStart(week.program.week_one ?? week.program.start_date, week.weekNo) : null);
  const when = $derived(started ? stateOf(started) : 'running');
  /** Its 7 days are over and it isn't finished: "Week 1 ended 4 days ago" (owner, 2026-12-21). */
  const ended = $derived(started && (when === 'late' || when === 'inactive') ? endedWords(started) : '');
  const days = $derived(Array.from({ length: 7 }, (_, k) => ((first + k) % 7) + 1));
  const planned = $derived(week?.items.some((i) => i.day) ?? false);
  const today = (new Date().getDay() + 6) % 7 + 1;
  const minutes = (items: It[]) => items.reduce((n, i) => n + i.minutes, 0);
</script>

{#snippet item(it: It)}
  {@const of = week!.items.filter((x) => x.exercise_id === it.exercise_id).length}
  <div class="card">
    <div class="row" style="flex-wrap:nowrap;gap:12px">
      <ExerciseIcon of={{ ...it, ...it.library }} />
      <div style="flex:1;min-width:0"><strong>{it.name}</strong>
        <div class="muted">{[formatTarget(it.type, performed(it.target, it.log?.actual)), of > 1 ? `${sessionPlace(it, week!.items, first)}/${of}` : ''].filter(Boolean).join(' · ')}</div></div>
      <span class="muted">{it.log ? (it.log.done ? effort(it.log.rpe) : 'skipped') : ''}</span>
    </div>
    {#if sessionPlace(it, week!.items, first) === 1 && (it.library?.description || it.library?.image_path)}
      <details>
        <summary class="muted">How to</summary>
        <ExerciseInfo name={it.name} {...it.library} />
      </details>
    {/if}
    {#if it.log?.note}<div class="muted">“{it.log.note}”</div>{/if}
    <Comments target={{ week_item_id: it.id }} ownerId={id} {myId} bind:comments={comments[it.id]} />
  </div>
{/snippet}

<button class="link" onclick={() => history.back()}>‹ Back</button>
{#if who}
  <!-- The relation sits under the name, so the mantra has the whole width; buttons (add, accept…) get their own row. -->
  <div class="head"><Avatar {id} size={64} zoom name={who.name} />
    <div class="who"><h1>{who.name}</h1>
      {#if who.relation === 'friend'}<span class="tag"><Icon name="check" size={13} />Friend</span>{/if}
      <Mantra {id} lines={3} /></div></div>
  {#if who.relation !== 'friend' && who.relation !== 'me'}<div class="actions"><FriendButtons person={who} onchange={load} /></div>{/if}
{/if}
{#if hidden}
  <p class="muted">{!who ? 'This profile isn’t available.' : who.relation === 'blocked' ? 'You blocked this person. You don’t see each other’s profiles, activity or comments.'
    : who.relation === 'asked' ? 'This profile is private. You’ll see their training once they accept.' : 'This profile is private. Only friends see their training.'}</p>
{:else if week}
  {#if week.program}
    <h2>{week.program.cycle.name}</h2>
    <p><strong>Goal:</strong> {week.program.cycle.goal}</p>
    <p class="muted">{blockLabel(week.program)} · {isDeload(week.weekNo, week.program.weeks) ? 'deload week' : `week ${week.weekNo} of ${week.program.weeks}`}</p>
    {#if ended}
      <p class="ended" role="note"><Icon name="clock" size={18} /><span>{isDeload(week.weekNo, week.program.weeks) ? 'Deload week' : `Week ${week.weekNo}`} ended {ended}</span><span class="range">{dayRange(started!)}</span></p>
    {/if}
    {#if planned}
      {#each [null, ...days] as d (d ?? 0)}
        {@const items = on(d)}
        {@const date = d ? dateOfDay(started ?? undefined, d) : null}
        {#if d || items.length}
          <div class="day" role="group" aria-label={d ? DAYS[d - 1] : 'Not planned'}>
            <h3>{d ? DAYS[d - 1] : 'Not planned'}{#if date}<span class="date">{shortDay(date)}</span>{/if}{#if d === today && when === 'running'}<span class="tag">Today</span>{/if}{#if items.length}<span class="time">{formatMinutes(minutes(items))}</span>{/if}</h3>
            {#each items as it (it.id)}{@render item(it)}{:else}<p class="rest">Rest</p>{/each}
          </div>
        {/if}
      {/each}
    {:else}
      {#each on(null) as it (it.id)}{@render item(it)}{/each}
    {/if}
  {:else}
    <p class="muted">No active block right now.</p>
  {/if}

  <h2>Achievements</h2>
  {#each achievements as a (a.id)}
    <div class="card">
      🏆 <strong>{a.name}</strong> {a.grade} · {a.style} <span class="muted">· {a.discipline} · {a.date}</span>
      {#if a.note}<div class="muted">{a.note}</div>{/if}
      <Comments target={{ achievement_id: a.id }} ownerId={id} {myId} bind:comments={comments[a.id]} />
    </div>
  {:else}
    <p class="muted">No sends logged yet.</p>
  {/each}
{:else if !error}
  <p class="muted">Loading…</p>
{/if}
{#if who && who.relation !== 'me' && who.relation !== 'blocked'}
  <Danger after={load} actions={[
    ...(who.relation === 'friend' ? [{ label: 'Remove friend', ask: `Remove ${who.name}? You’ll both need to ask again to be friends.`, run: run('remove') }] : []),
    { label: 'Block', ask: `Block ${who.name}? They can’t see you, comment, or ask to be your friend, and you won’t see them. Their comments on your profile are deleted for good.`, run: run('block') },
  ]} />
{/if}
{#if error}<p class="error">{error}</p>{/if}

<style>
  .head { display: flex; align-items: center; gap: 14px; min-width: 0; }
  .tag { display: inline-flex; align-items: center; gap: 3px; margin: 3px 0 4px; padding: 2px 8px 2px 6px; border-radius: 10px; background: var(--field); font-size: 12px; font-weight: 500; color: var(--muted); }
  .actions { margin-top: 10px; }
  .head h1 { margin: 0; overflow-wrap: anywhere; }
  .who { min-width: 0; }
  .day h3 { display: flex; align-items: center; gap: 8px; margin: 18px 0 8px; font-size: 17px; }
  .day .time { margin-left: auto; font-size: 14px; font-weight: 400; color: var(--muted); }
  .day .tag { font-size: 12px; font-weight: 500; background: var(--field); border-radius: 8px; padding: 2px 8px; }
  .rest { margin: 0 2px 4px; font-size: 13px; color: #9a9ca6; }
  .day .date { font-size: 14px; font-weight: 400; color: var(--muted); margin-left: -2px; }
  /* A week that is over and not finished: a pale tint of --warn, so it can't pass for this week (owner, 2026-12-21). */
  .ended { display: flex; align-items: center; gap: 8px; margin: 12px 0 0; padding: 10px 14px; border-radius: 12px;
    background: rgb(185 58 36 / 0.08); color: var(--warn); font-weight: 500; }
  .ended .range { margin-left: auto; font-size: 13px; font-weight: 400; opacity: 0.8; white-space: nowrap; }
</style>
