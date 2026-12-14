<script lang="ts">
  // My week while planning: each exercise is dragged to a day, in the list or on the bar at the bottom.
  import { onMount } from 'svelte';
  import { estimateMinutes, formatMinutes } from 'coach-core';
  import { DAYS, planDay, type Item, type Week } from '../lib/data.svelte.ts';
  import { formatTarget } from '../lib/values.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import Icon from './Icon.svelte';

  let { week = $bindable(), on, ondone }: { week: Week; on: (day: number | null) => Item[]; ondone: () => void } = $props();
  let error = $state('');
  // Tapped, waiting for a day to be tapped.
  let selected = $state<string | null>(null);
  let drag = $state<{ id: string; x: number; y: number; over: string | null } | null>(null);
  let start: { id: string; x: number; y: number } | null = null;
  let dragged = false; // the click that ends a drag isn't a tap
  let bar: HTMLElement;

  onMount(() => {
    const timer = setInterval(scrollAtEdge, 16);
    return () => clearInterval(timer);
  });

  const exerciseOf = (i: Item) => week.exercises.find((e) => e.id === i.exercise_id)!;

  const timeOf = (i: Item) => estimateMinutes(exerciseOf(i), i.target);
  const total = (items: Item[]) => items.reduce((sum, i) => sum + timeOf(i).minutes, 0);
  const unknown = $derived(new Set(week.items.filter((i) => !timeOf(i).known).map((i) => i.exercise_id)).size);

  async function move(id: string, day: number | null) {
    const item = week.items.find((i) => i.id === id);
    selected = null;
    if (!item || (item.day ?? null) === day) return;
    const before = item.day ?? null;
    item.day = day;
    error = '';
    try {
      await planDay($state.snapshot(week) as Week, id, day);
    } catch {
      if (item.day === day) item.day = before;
      error = 'Couldn’t save that. Check your connection and try again.';
    }
  }

  // A finger drags by the icon or the grip, and scrolls the page anywhere else. A mouse drags anywhere.
  function down(e: PointerEvent, id: string) {
    if (e.button !== 0 || !e.isPrimary) return;
    dragged = false;
    if (e.pointerType !== 'mouse' && !(e.target as Element).closest('.grab')) return;
    start = { id, x: e.clientX, y: e.clientY };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  const zone = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-day]')?.dataset.day ?? null;
  function moved(e: PointerEvent) {
    if (!start) return;
    if (!drag && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 6) return;
    dragged = true;
    selected = null;
    drag = { id: start.id, x: e.clientX, y: e.clientY, over: zone(e.clientX, e.clientY) };
  }
  function up() {
    if (drag?.over != null) void move(drag.id, Number(drag.over) || null);
    cancel();
  }
  function cancel() {
    start = null;
    drag = null;
  }
  function scrollAtEdge() {
    if (!drag) return;
    const bottom = bar.getBoundingClientRect().top;
    const by = drag.y < 70 ? -8 : drag.y > bottom - 50 && drag.y < bottom ? 8 : 0;
    if (!by) return;
    scrollBy(0, by);
    drag.over = zone(drag.x, drag.y);
  }
  function tap(id: string) {
    if (dragged) return void (dragged = false);
    selected = selected === id ? null : id;
  }
  const dragging = $derived(drag ? week.items.find((i) => i.id === drag!.id) : undefined);
</script>

{#snippet place(day: number | null, label: string)}
  {@const items = on(day)}
  <div class="day" class:over={drag?.over === String(day ?? 0)} data-day={day ?? 0} role="group" aria-label={label}>
    <h2>{label}{#if items.length}<span class="muted">{formatMinutes(total(items))}</span>{/if}</h2>
    {#each items as i (i.id)}
      {@const ex = exerciseOf(i)}
      <button class="item" class:on={selected === i.id} class:lifted={drag?.id === i.id} aria-pressed={selected === i.id}
        onpointerdown={(e) => down(e, i.id)} onpointermove={moved} onpointerup={up} onpointercancel={cancel} onclick={() => tap(i.id)}
        aria-label={`${ex.name}${ex.sessions_per_week > 1 ? ` ${i.session_no}/${ex.sessions_per_week}` : ''}`}>
        <span class="grab"><ExerciseIcon of={{ ...ex, ...ex.library }} size={40} /></span>
        <span class="text"><span>{ex.name}</span>
          <span class="muted">{[formatTarget(ex.type, i.target), ex.sessions_per_week > 1 ? `${i.session_no}/${ex.sessions_per_week}` : '', week.logs[i.id]?.done ? 'done' : ''].filter(Boolean).join(' · ')}</span></span>
        <span class="grab grip"><Icon name="grip-vertical" size={20} /></span>
      </button>
    {/each}
  </div>
{/snippet}

<p class="total"><strong>Total: {week.items.length} exercise{week.items.length === 1 ? '' : 's'} · about {formatMinutes(total(week.items))}</strong>
  <span class="muted">Without warm-up.{#if unknown}{' '}{unknown === 1 ? 'One exercise' : `${unknown} exercises`} without a known time count{unknown === 1 ? 's' : ''} as 1 min.{/if}</span></p>
<p class="muted">Drag each exercise by its icon to a day. Or tap it, then tap the day below.</p>
{#if on(null).length || drag}{@render place(null, 'Not planned')}{/if}
{#each DAYS as label, d}{@render place(d + 1, label)}{/each}

{#if drag && dragging}
  <div class="ghost" style={`left:${drag.x}px;top:${drag.y}px`}><ExerciseIcon of={{ ...exerciseOf(dragging), ...exerciseOf(dragging).library }} size={56} /></div>
{/if}

<div class="plan-bar" bind:this={bar}>
  <div class="in">
    {#if error}<p class="error" role="alert">{error}</p>{/if}
    <div class="days">
      {#each DAYS as label, d}
        <button data-day={d + 1} class:ready={selected} class:over={drag?.over === String(d + 1)} disabled={!selected && !drag} aria-label={`Move to ${label}`} onclick={() => selected && move(selected, d + 1)}>
          {label.slice(0, 3)}<span>{on(d + 1).length || '–'}</span><span class="time">{on(d + 1).length ? formatMinutes(total(on(d + 1)), true) : ''}</span></button>
      {/each}
    </div>
    {#if selected && week.items.find((i) => i.id === selected)?.day}
      <button class="wide" onclick={() => move(selected!, null)}>Remove from the plan</button>
    {:else}
      <button class="primary wide" onclick={ondone}>Done</button>
    {/if}
  </div>
</div>

<style>
  .day { padding: 8px; margin: 8px 0; border-radius: 16px; background: var(--field); }
  .day.over, .days .over { box-shadow: 0 0 0 2px var(--text); }
  .total { margin: 4px 0 10px; }
  .total span { display: block; }
  .day h2 { font-size: 14px; margin: 2px 4px; display: flex; justify-content: space-between; }
  .day h2 span { font-weight: 400; }
  .item { display: flex; align-items: center; gap: 10px; width: 100%; padding: 6px 4px 6px 8px; margin-top: 6px; background: var(--card); box-shadow: var(--shadow); border-radius: 14px; text-align: left;
    user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; font-size: 14px; }
  .item.on { box-shadow: 0 0 0 2px var(--text); }
  .item.lifted { opacity: 0.3; }
  .grab { touch-action: none; }
  .grip { padding: 12px 10px; color: var(--muted); }
  .text { flex: 1; min-width: 0; display: flex; flex-direction: column; overflow-wrap: anywhere; line-height: 1.3; }
  .ghost { position: fixed; z-index: 10; pointer-events: none; transform: translate(-50%, -60%) scale(1.08); filter: drop-shadow(0 8px 14px rgb(23 24 28 / 0.25)); }
  .plan-bar { position: fixed; z-index: 5; left: 0; right: 0; bottom: 0; background: var(--bg); border-top: 1px solid var(--line); padding: 10px 12px calc(12px + env(safe-area-inset-bottom)); }
  .in { max-width: 528px; margin: 0 auto; }
  .days { display: grid; grid-template-columns: repeat(7, 1fr); gap: 5px; margin-bottom: 10px; }
  .days button { padding: 6px 0; font-size: 13px; display: grid; justify-items: center; line-height: 1.25; }
  .days button:disabled { opacity: 1; }
  .days span { font-size: 12px; font-weight: 400; opacity: 0.65; }
  .days .time { min-height: 1.25em; }
  .days .ready { background: var(--text); color: #fff; }
</style>
