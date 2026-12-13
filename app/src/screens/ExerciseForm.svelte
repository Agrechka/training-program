<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import type { ExType } from 'coach-core';
  import { deleteExercise, GRIP_LABEL, imageUrl, kindOf, myExercise, saveExercise, shrink, TYPE_LABEL, type Draft, type LibraryExercise } from '../lib/library.ts';

  let { id }: { id: string } = $props();
  let old = $state<LibraryExercise | null>(null);
  let d = $state<Draft>({ name: '', type: 'REPS', discipline: null, grip: null, description: '' });
  // undefined: keep the current photo; null: remove it
  let image = $state.raw<Blob | null | undefined>(undefined);
  let preview = $state<string | null>(null);
  let loaded = $state(false);
  let busy = $state(false);
  let confirming = $state(false);
  let error = $state('');

  onMount(async () => {
    try {
      if (id !== 'new') {
        old = await myExercise(id);
        if (!old) throw new Error('This exercise isn’t in your list any more.');
        d = { name: old.name, type: old.type, discipline: old.discipline, grip: old.grip, description: old.description ?? '' };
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

  async function run(action: () => Promise<void>) {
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
    void run(() => saveExercise(old, $state.snapshot(d), image));
  }
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>{id === 'new' ? 'New exercise' : 'Edit exercise'}</h1>
{#if loaded}
  <label for="ex-name">Name</label>
  <input id="ex-name" bind:value={d.name} maxlength="200" />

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

  <label for="ex-desc">Description</label>
  <textarea id="ex-desc" rows="5" maxlength="2000" bind:value={d.description}
    placeholder="How to do it, what to watch out for, what makes it easier or harder"></textarea>

  <label for="ex-image">Image</label>
  {#if preview}<img src={preview} alt={`How to do ${d.name}`} />{/if}
  <div class="row">
    <input id="ex-image" type="file" accept="image/*" onchange={pick} />
    {#if preview}<button class="link" onclick={() => { image = null; show(null); }}>Remove image</button>{/if}
  </div>
  <p class="muted">If your profile is public, other climbers can find this exercise and copy it, with its description and image.</p>

  <div class="row">
    <button class="primary" disabled={busy} onclick={save}>Save</button>
    {#if old && !confirming}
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
  img { display: block; max-width: 100%; max-height: 360px; border-radius: 10px; margin: 8px 0; }
</style>
