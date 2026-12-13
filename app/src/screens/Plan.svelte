<script lang="ts">
  import { onMount } from 'svelte';
  import { DAYS, loadWeek, planDay, type Item, type Week } from '../lib/data.svelte.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';

  let week = $state<Week | null>(null);
  let loaded = $state(false);
  let error = $state('');
  // Tapped, waiting for a day to be tapped.
  let selected = $state<string | null>(null);
  let drag = $state<{ id: string; x: number; y: number; over: string | null } | null>(null);
  let start: { id: string; x: number; y: number } | null = null;
  let dragged = false; // the click that ends a drag isn't a tap

  onMount(() => {
    loadWeek().then((w) => (week = w), (e) => (error = (e as Error).message)).finally(() => (loaded = true));
    const timer = setInterval(scrollAtEdge, 16);
    return () => clearInterval(timer);
  });

  const exerciseOf = (i: Item) => week!.exercises.find((e) => e.id === i.exercise_id)!;
  /** In the block's order: fingers and power first, when fresh. */
  const on = (day: number | null) => week!.items.filter((i) => (i.day ?? null) === day)
    .sort((a, b) => exerciseOf(a).sort_order - exerciseOf(b).sort_order || a.session_no - b.session_no);

  async function move(id: string, day: number | null) {
    const item = week?.items.find((i) => i.id === id);
    selected = null;
    if (!week || !item || (item.day ?? null) === day) return;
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

  function down(e: PointerEvent, id: string) {
    if (e.button !== 0 || !e.isPrimary) return;
    start = { id, x: e.clientX, y: e.clientY };
    dragged = false;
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
    const by = drag.y < 70 ? -8 : drag.y > innerHeight - 70 ? 8 : 0;
    if (!by) return;
    scrollBy(0, by);
    drag.over = zone(drag.x, drag.y);
  }
  function tap(id: string) {
    if (dragged) return void (dragged = false);
    selected = selected === id ? null : id;
  }
  const dragging = $derived(drag && week ? week.items.find((i) => i.id === drag!.id) : undefined);
</script>

{#snippet tile(i: Item)}
  {@const ex = exerciseOf(i)}
  <button class="tile" class:on={selected === i.id} class:lifted={drag?.id === i.id} class:done={week!.logs[i.id]?.done}
    aria-pressed={selected === i.id} onpointerdown={(e) => down(e, i.id)} onpointermove={moved} onpointerup={up} onpointercancel={cancel}
    onclick={() => tap(i.id)} aria-label={`${ex.name}${ex.sessions_per_week > 1 ? ` ${i.session_no}/${ex.sessions_per_week}` : ''}`}>
    <ExerciseIcon of={{ ...ex, ...ex.library }} size={44} /><span class="name">{ex.name}</span>
  </button>
{/snippet}

{#snippet place(day: number | null, label: string)}
  <div class="day" class:over={drag?.over === String(day ?? 0)} data-day={day ?? 0} role="group" aria-label={label}>
    <button class="label" disabled={!selected} aria-label={selected ? `Move to ${label}` : label} onclick={() => move(selected!, day)}>{day ? label.slice(0, 3) : label}</button>
    <div class="tiles">{#each on(day) as i (i.id)}{@render tile(i)}{/each}</div>
  </div>
{/snippet}

<button class="link" onclick={() => (location.hash = '/')}>‹ Back</button>
<h1>Plan your week</h1>
{#if !loaded}
  <p class="muted">Loading…</p>
{:else if week}
  <p class="muted">{selected ? 'Now tap a day.' : 'Drag each exercise to a day, or tap it and then the day.'}</p>
  {#if on(null).length || drag}<div class="tray">{@render place(null, 'Not planned')}</div>{/if}
  {#each DAYS as label, d}{@render place(d + 1, label)}{/each}
{:else if !error}
  <p class="muted">Start a block first.</p>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if drag && dragging}
  <div class="ghost" style={`left:${drag.x}px;top:${drag.y}px`}><ExerciseIcon of={{ ...exerciseOf(dragging), ...exerciseOf(dragging).library }} size={56} /></div>
{/if}

<style>
  .day { display: flex; gap: 8px; align-items: stretch; min-height: 64px; padding: 6px; margin: 6px 0; border-radius: 16px; background: var(--field); }
  .tray .day { flex-direction: column; background: none; box-shadow: var(--shadow); gap: 0; margin-bottom: 14px; }
  .day.over { box-shadow: 0 0 0 2px var(--text); }
  .label { width: 48px; flex: none; padding: 0 4px; background: none; font-size: 14px; border-radius: 12px; }
  .label:disabled { opacity: 1; }
  .label:not(:disabled) { background: var(--text); color: #fff; }
  .tray .label { width: auto; align-self: flex-start; min-height: 32px; padding: 0 8px; }
  .tray .label:disabled { color: var(--muted); }
  .tiles { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; min-width: 0; }
  .tile { width: 72px; background: none; padding: 4px 2px; display: flex; flex-direction: column; align-items: center; gap: 4px; border-radius: 14px;
    touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; cursor: grab; }
  .tile.on { box-shadow: 0 0 0 2px var(--text); }
  .tile.lifted { opacity: 0.3; }
  .tile.done { opacity: 0.5; }
  .name { font-size: 11px; font-weight: 400; line-height: 1.2; max-width: 100%; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .ghost { position: fixed; z-index: 10; pointer-events: none; transform: translate(-50%, -60%) scale(1.08); filter: drop-shadow(0 8px 14px rgb(23 24 28 / 0.25)); }
</style>
