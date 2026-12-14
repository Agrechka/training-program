<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { CATALOG, FOCUS, FOCUS_LABEL, recommendedSwaps, type ExType, type Focus } from 'coach-core';
  import { EXERCISE_ICONS } from '../lib/icons.ts';
  import { COLORS, lookOf } from '../lib/look.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import { deleteExercise, GRIP_LABEL, imageUrl, kindOf, myExercise, saveExercise, shrink, TYPE_LABEL, type Draft, type LibraryExercise } from '../lib/library.ts';

  // Inside a block (onsaved and oncancel given) it opens in place instead of as a page.
  let { id, name = '', onsaved, oncancel }: {
    id: string; name?: string; onsaved?: (e: LibraryExercise) => void; oncancel?: () => void;
  } = $props();
  /** 'new/<recommended exercise>': my own version of it. */
  const from = $derived(id.startsWith('new/') ? CATALOG.find((c) => c.id === id.slice(4)) : undefined);
  const close = () => (oncancel ? oncancel() : history.back());
  let old = $state<LibraryExercise | null>(null);
  let d = $state<Draft>({ name: '', type: 'REPS', discipline: null, grip: null, description: '', icon: null, color: null, focus: [] });
  let picking = $state(false);
  const swaps = $derived(recommendedSwaps(d).map((e) => e.name));
  const swapText = $derived(swaps.length
    ? `Can be swapped with ${swaps.slice(0, 3).join(', ')}${swaps.length > 3 ? ` and ${swaps.length - 3} more` : ''}.`
    : d.focus.length ? `No GetStrong exercise matches yet. ${d.type === 'SESSION' ? 'Choose a phase.' : 'Choose one body part, like Fingers or Pull, and a phase.'}` : '');
  const look = $derived(lookOf({ ...d, movement_key: old?.movement_key }));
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
      else if (from) d = { name: `My ${from.name.charAt(0).toLowerCase()}${from.name.slice(1)}`, type: from.type, discipline: from.discipline, grip: from.grip, description: from.description, icon: from.icon, color: from.color, focus: [...from.focus] };
      else {
        old = await myExercise(id);
        if (!old) throw new Error('This exercise isn’t in your list any more.');
        d = { name: old.name, type: old.type, discipline: old.discipline, grip: old.grip, description: old.description ?? '', icon: old.icon, color: old.color, focus: [...old.focus] };
        if (old.image_path) void imageUrl(old.image_path).then((u) => { if (image === undefined) preview = u; });
      }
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

  function setType(t: ExType) {
    d.type = t;
    d.discipline = t === 'SESSION' ? 'bouldering' : null;
    d.grip = t === 'HANG' ? 'half_crimp' : null;
  }

  // Choosing one keeps the other as shown, so the tile never changes by surprise.
  function style(p: { icon?: string; color?: string }) {
    d.icon = p.icon ?? look.icon;
    d.color = p.color ?? look.color;
  }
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
      <ExerciseIcon of={look} size={64} /><span>Icon</span>
    </button>
    <div style="flex:1"><label for="ex-name">Name</label><input id="ex-name" bind:value={d.name} maxlength="200" /></div>
  </div>
  {#if picking}
    <div class="card">
      <div class="colors" role="group" aria-label="Colour">
        {#each COLORS as c}<button style={`background:var(--${c})`} class:on={look.color === c} aria-label={c} aria-pressed={look.color === c} onclick={() => style({ color: c })}></button>{/each}
      </div>
      <div class="icons" role="group" aria-label="Icons">
        {#each Object.entries(EXERCISE_ICONS) as [key, { label }]}
          <button class:on={look.icon === key} aria-label={label} title={label} aria-pressed={look.icon === key} onclick={() => style({ icon: key })}>
            <ExerciseIcon of={{ icon: key, color: look.color }} size={44} />
          </button>
        {/each}
      </div>
    </div>
  {/if}

  {#if old}
    <p class="muted">{kindOf(old)}</p>
  {:else}
    <label for="ex-type">Type</label>
    <div class="row">
      <select id="ex-type" value={d.type} onchange={(e) => setType((e.currentTarget as HTMLSelectElement).value as ExType)}>
        {#each Object.entries(TYPE_LABEL) as [v, label]}<option value={v}>{label}</option>{/each}
      </select>
      {#if d.type === 'SESSION'}
        <select bind:value={d.discipline} aria-label="Discipline">
          <option value="bouldering">Bouldering</option>
          <option value="rope">Rope</option>
        </select>
      {:else if d.type === 'HANG'}
        <select bind:value={d.grip} aria-label="Grip">
          {#each Object.entries(GRIP_LABEL) as [v, label]}<option value={v}>{label}</option>{/each}
        </select>
      {/if}
    </div>
  {/if}

  <p class="label" id="focus-label">Trains</p>
  <p class="muted hint">{d.type === 'SESSION' ? 'Choose the phases it suits.' : 'Choose the body part and the phases it suits.'} Used to swap exercises in a block.</p>
  <div class="row" role="group" aria-labelledby="focus-label" style="gap:6px">
    {#each FOCUS as f}<button class="pill" class:on={d.focus.includes(f)} aria-pressed={d.focus.includes(f)} onclick={() => toggleFocus(f)}>{FOCUS_LABEL[f]}</button>{/each}
  </div>
  <p class="muted hint" aria-live="polite">{swapText}</p>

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
{#if error}<p class="error">{error}</p>{/if}

<style>
  .head { display: flex; gap: 14px; align-items: flex-end; }
  .head label { margin-top: 0; }
  .tile { background: none; padding: 0; display: grid; justify-items: center; gap: 4px; font-size: 12px; color: var(--muted); }
  .colors { display: flex; gap: 12px; margin-bottom: 12px; }
  .colors button { width: 44px; border-radius: 50%; padding: 0; }
  .colors button.on { box-shadow: 0 0 0 2px #fff, 0 0 0 4px var(--text); }
  .icons { display: grid; grid-template-columns: repeat(auto-fill, minmax(50px, 1fr)); gap: 8px; }
  .icons button { background: none; padding: 3px; border-radius: 16px; display: grid; place-items: center; }
  .icons button.on { box-shadow: 0 0 0 2px var(--text); }
  .label { font-size: 13px; color: var(--muted); margin: 14px 0 6px; }
  .hint { margin: 6px 0; font-size: 13px; }
  .pill { padding: 6px 12px; min-height: 36px; font-size: 13px; font-weight: 400; border-radius: 18px; }
  .pill.on { background: var(--text); color: #fff; }
  img { display: block; max-width: 100%; max-height: 360px; border-radius: 10px; margin: 8px 0; }
</style>
