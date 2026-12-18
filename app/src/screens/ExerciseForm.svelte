<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { BODY_TAGS, CATALOG, FOCUS_LABEL, GROUP_LABEL, groupOf, recommendedSwaps, TRACK_LABEL, TRACKS, tracksFor, typeFor, type Focus, type Track } from 'coach-core';
  import { EXERCISE_ICONS } from '../lib/icons.ts';
  import { colorOf, lookOf } from '../lib/look.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { deleteExercise, GRIP_LABEL, imageUrl, myExercise, saveExercise, shrink, tracksNow, type Draft, type LibraryExercise } from '../lib/library.ts';

  /** Two rows of three: what most exercises need comes first. */
  const TICKS: Track[] = ['sets', 'reps', 'edge', 'time', 'weight', 'distance'];

  // Inside a block (onsaved and oncancel given) it opens in place instead of as a page.
  let { id, name = '', onsaved, oncancel }: {
    id: string; name?: string; onsaved?: (e: LibraryExercise) => void; oncancel?: () => void;
  } = $props();
  /** 'new/<recommended exercise>': my own version of it. */
  const from = $derived(id.startsWith('new/') ? CATALOG.find((c) => c.id === id.slice(4)) : undefined);
  const close = () => (oncancel ? oncancel() : history.back());
  let old = $state<LibraryExercise | null>(null);
  let d = $state<Draft>({ name: '', tracks: [], discipline: null, grip: null, description: '', icon: null, focus: [] });
  /** Its ticks when it was opened. */
  let before = $state<Track[]>([]);
  const retracked = $derived(before.join() !== d.tracks.join());
  /** What decides its group, colour and swaps. */
  const shown = $derived({ ...d, type: old?.type ?? typeFor(d.tracks, d.discipline), movement_key: old?.movement_key });
  let picking = $state(false);
  const swaps = $derived(recommendedSwaps(shown).map((e) => e.name));
  const swapText = $derived(swaps.length
    ? `Can be swapped with ${swaps.slice(0, 3).join(', ')}${swaps.length > 3 ? ` and ${swaps.length - 3} more` : ''}.`
    : '');
  const look = $derived(lookOf(shown));
  // undefined: keep the current photo; null: remove it
  let image = $state.raw<Blob | null | undefined>(undefined);
  let preview = $state<string | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let confirming = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      if (id === 'new') d.name = name;
      else if (from) d = { name: `My ${from.name.charAt(0).toLowerCase()}${from.name.slice(1)}`, tracks: tracksFor(from, from.target), discipline: from.discipline, grip: from.grip, description: from.description, icon: from.icon, focus: [...from.focus] };
      else {
        old = await myExercise(id);
        if (!old) throw new Error('This exercise isn’t in your list any more.');
        const now = await tracksNow(old);
        d = { name: old.name, tracks: TRACKS.filter((t) => now.includes(t)), discipline: old.discipline, grip: old.grip, description: old.description ?? '', icon: old.icon, focus: [...old.focus] };
        if (old.image_path) void imageUrl(old.image_path).then((u) => { if (image === undefined) preview = u; });
      }
      before = [...d.tracks];
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  function show(url: string | null) {
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    preview = url;
  }
  onDestroy(() => show(null));

  function toggle(t: Track) {
    d.tracks = TRACKS.filter((x) => (x === t ? !d.tracks.includes(x) : d.tracks.includes(x)));
    if (!d.tracks.includes('sets')) d.tracks = d.tracks.filter((x) => x !== 'sides');
    if (t === 'edge') d.grip = d.tracks.includes('edge') ? old?.grip ?? 'half_crimp' : null;
  }
  /** How the ticks work together, in a line. */
  const ticked = $derived.by(() => {
    const has = (t: Track) => d.tracks.includes(t), rest = d.tracks.filter((t) => t !== 'sets' && t !== 'sides' && !(t === 'time' && has('reps')));
    if (!d.tracks.length) return 'Nothing to count: you log how hard it was, and a note.';
    const names = rest.map((t, i) => (i ? TRACK_LABEL[t].toLowerCase() : TRACK_LABEL[t])).join(', ');
    return [has('sets') && rest.length ? `${names}: for each set${has('sides') ? ', on each side' : ''}.` : '', has('time') && has('reps') ? 'Time: for each rep.' : '', has('sets') ? '' : 'Done in one go, without sets.'].filter(Boolean).join(' ');
  });

  const group = $derived(groupOf(shown));
  function toggleFocus(f: Focus) {
    d.focus = d.focus.includes(f) ? d.focus.filter((x) => x !== f) : [...d.focus, f];
  }

  async function pick(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    error = '';
    busy = true;
    try {
      image = await shrink(file);
      show(URL.createObjectURL(image));
    } catch (err) {
      error = (err as Error).message;
    }
    busy = false;
  }

  async function run(action: () => Promise<unknown>) {
    busy = true;
    error = '';
    try {
      await action();
      history.back();
    } catch (e) {
      error = (e as Error).message;
    }
    busy = false;
  }
  function save() {
    if (!d.name.trim()) return void (error = 'Give the exercise a name.');
    if (!onsaved) return void run(() => saveExercise(old, $state.snapshot(d), image));
    busy = true;
    error = '';
    saveExercise(old, $state.snapshot(d), image).then(onsaved, (e) => (error = (e as Error).message)).finally(() => (busy = false));
  }
</script>

<button class="link" onclick={close}>‹ Back</button>
<h1>{id === 'new' ? 'New exercise' : from ? 'My own version' : 'Edit exercise'}</h1>
{#if loaded}
  <div class="head">
    <button class="tile" aria-label="Choose icon" aria-expanded={picking} onclick={() => (picking = !picking)}>
      <ExerciseIcon of={shown} size={64} /><span>Icon</span>
    </button>
    <div style="flex:1"><label for="ex-name">Name</label><input id="ex-name" bind:value={d.name} maxlength="200" /></div>
  </div>
  {#if picking}
    <div class="card">
      <div class="icons" role="group" aria-label="Icons">
        {#each Object.entries(EXERCISE_ICONS) as [key, { label }]}
          <button class:on={look.icon === key} aria-label={label} title={label} aria-pressed={look.icon === key} onclick={() => (d.icon = key)}>
            <ExerciseIcon of={{ ...shown, icon: key }} size={44} />
          </button>
        {/each}
      </div>
    </div>
  {/if}

  <p class="label" id="track-label">What do you track?</p>
  <div class="ticks" role="group" aria-labelledby="track-label">
    {#each TICKS as t}<button class="pill" class:on={d.tracks.includes(t)} aria-pressed={d.tracks.includes(t)} onclick={() => toggle(t)}>{TRACK_LABEL[t]}</button>{/each}
  </div>
  <p class="muted hint" aria-live="polite" data-testid="ticked">{ticked}</p>
  {#if d.tracks.includes('sets') && !d.discipline}
    <label class="row sides"><input type="checkbox" style="width:auto" checked={d.tracks.includes('sides')} onchange={() => toggle('sides')} /> <span><span class="word">Each side:</span> always one arm or leg at a time</span></label>
  {/if}
  {#if d.tracks.includes('edge')}
    <label for="ex-kind">Grip</label>
    <select id="ex-kind" bind:value={d.grip}>
      {#each Object.entries(GRIP_LABEL) as [v, label]}<option value={v}>{label}</option>{/each}
    </select>
  {/if}
  {#if old && retracked}<p class="muted hint" role="status">Past logs stay the same. Your next sessions ask for these numbers: set them in Edit week.</p>{/if}

  <p class="label" id="body-label">What does it train?</p>
  <div class="row" role="group" aria-labelledby="body-label" style="gap:6px">
    <button class="pill" class:on={d.discipline} aria-pressed={!!d.discipline} onclick={() => { d.discipline = d.discipline ? null : old?.discipline ?? 'bouldering'; if (d.discipline) d.tracks = d.tracks.filter((t) => t !== 'sides'); }}><span class="dot" style="background:var(--red)"></span>Climbing</button>
    {#each BODY_TAGS as f}<button class="pill" class:on={d.focus.includes(f)} aria-pressed={d.focus.includes(f)} onclick={() => toggleFocus(f)}><span class="dot" style={`background:var(--${colorOf(groupOf({ type: 'REPS', focus: [f] }))})`}></span>{FOCUS_LABEL[f]}</button>{/each}
  </div>
  {#if d.discipline}
    <label for="ex-climb">Kind of climbing</label>
    <select id="ex-climb" bind:value={d.discipline}>
      <option value="bouldering">Bouldering</option>
      <option value="rope">Rope</option>
    </select>
  {/if}
  <p class="muted hint" aria-live="polite" data-testid="group">{group
    ? `Shown with ${GROUP_LABEL[group].toLowerCase()}.${d.focus.filter((f) => (BODY_TAGS as readonly Focus[]).includes(f)).length + (d.discipline ? 1 : 0) > 1 ? ' With several, the first one here decides.' : ''}`
    : 'Gives the exercise its colour and its place in your block.'}</p>
  {#if swapText}<p class="muted hint" aria-live="polite">{swapText}</p>{/if}

  <label for="ex-desc">Description</label>
  <textarea id="ex-desc" rows="5" maxlength="2000" bind:value={d.description}
    placeholder="How to do it, RPE, sets and reps"></textarea>

  <label for="ex-image">Image</label>
  {#if preview}<img src={preview} alt={`How to do ${d.name}`} />{/if}
  <div class="row">
    <input id="ex-image" type="file" accept="image/*" onchange={pick} />
    {#if preview}<button class="link" onclick={() => { image = null; show(null); }}>Remove image</button>{/if}
  </div>
  <p class="muted">Friends can find and copy this, and everyone if your profile is public.</p>

  <div class="row">
    <button class="primary" disabled={busy} onclick={save}>Save</button>
    {#if old && !confirming && !onsaved}
      <button class="link" onclick={() => (confirming = true)}>Delete</button>
    {/if}
  </div>
  {#if old && confirming}
    <div class="card">
      <p>Delete this exercise, its description and image? Your blocks and logs keep it by name.</p>
      <div class="row">
        <button disabled={busy} onclick={() => run(() => deleteExercise(old!))}>Delete exercise</button>
        <button class="link" onclick={() => (confirming = false)}>Cancel</button>
      </div>
    </div>
  {/if}
{:else if !error}
  <p class="muted">Loading…</p>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .head { display: flex; gap: 14px; align-items: flex-end; }
  .head label { margin-top: 0; }
  .tile { background: none; padding: 0; display: grid; justify-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
  .dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 6px; }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(50px, 1fr)); gap: 8px; }
  .icons button { background: none; padding: 3px; border-radius: 16px; display: grid; place-items: center; }
  .icons button.on { box-shadow: 0 0 0 2px var(--text); }
  .ticks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .ticks .pill { min-height: 44px; padding: 6px 4px; border-radius: 22px; font-size: 14px; }
  .label { font-size: 13px; color: var(--muted); margin: 14px 0 6px; }
  .sides { font-size: 14px; color: var(--muted); min-height: 44px; margin: 0; flex-wrap: nowrap; }
  .sides .word { color: var(--text); }
  .hint { margin: 6px 0; font-size: 13px; }
  .pill { padding: 6px 12px; min-height: 36px; font-size: 13px; font-weight: 400; border-radius: 18px; }
  .pill.on { background: var(--text); color: #fff; }
  img { display: block; max-width: 100%; max-height: 360px; border-radius: 10px; margin: 8px 0; }
</style>
