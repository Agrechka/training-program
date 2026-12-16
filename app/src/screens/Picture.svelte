<script lang="ts">
  import { onMount, tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { BEARDS, CHARACTERS, HAIRC, lineOf, nameOf, preset, SKIN, SKIN_NAMES, WOMAN_HAIR, type Look } from '../lib/avatar.ts';
  import { myPicture, saveLook, saveMantra, savePhoto } from '../lib/pictures.svelte.ts';
  import Avatar from './Avatar.svelte';

  let look = $state<Look | null>(null);
  let photo = $state<string | null>(null);
  let mantra = $state('');
  let writing = $state(false);
  let field = $state<HTMLTextAreaElement>();
  // The pencil stays with the last word, never alone on a line.
  const shown = $derived(mantra.trim() || (photo ? 'Tap to write your mantra' : look ? lineOf(look.theme) : ''));
  const cut = $derived(shown.lastIndexOf(' ') + 1);
  async function write() { writing = true; await tick(); field?.focus(); }
  let busy = $state(false);
  let error = $state('');
  let file = $state<HTMLInputElement>();

  onMount(async () => {
    try {
      const p = await myPicture();
      look = p.look;
      photo = p.photo;
      mantra = p.mantra ?? '';
    } catch (e) {
      error = (e as Error).message;
    }
  });

  // What I changed on this visit: every character in the grid shows it, and the one I pick keeps it.
  // Opening the screen again starts from the characters' own looks.
  let mine = $state<{ skin?: number; hairc?: string; hairW?: string; beard?: string; bald?: boolean }>({});
  function lookFor(theme: string, who: 'w' | 'm'): Look {
    const p = preset(theme, who, mine.skin ?? 0);
    return { ...p, hairc: mine.hairc ?? p.hairc,
      hair: who === 'w' ? mine.hairW ?? p.hair : mine.bald ? 'bald' : p.hair,
      beard: who === 'm' ? mine.beard ?? p.beard : 'none' };
  }
  // A new character brings its own line back (mantra emptied); a different look or woman/man keeps mine.
  const choose = (theme: string, who: 'w' | 'm') => { look = lookFor(theme, who); photo = null; };
  function set(p: typeof mine) {
    if (!look) return;
    mine = { ...mine, ...p };
    // Until I change it, the skin of my saved picture stays.
    if (mine.skin === undefined) mine.skin = look.skin;
    choose(look.theme, look.who);
  }

  async function save() {
    if (!look) return;
    busy = true;
    error = '';
    try {
      await (photo ? saveMantra(mantra) : saveLook(look, mantra));
      location.hash = '/profile';
    } catch {
      error = 'Not saved. Check your connection and try again.';
    }
    busy = false;
  }
  async function upload(f = file?.files?.[0]) {
    if (!f || busy) return;
    busy = true;
    error = '';
    try {
      await savePhoto(f);
      location.hash = '/profile';
    } catch (e) {
      error = (e as Error).message.includes('image') ? (e as Error).message : 'Not saved. Check your connection and try again.';
    }
    busy = false;
    if (file) file.value = '';
  }

  // On a computer, a photo can be dropped anywhere on this screen.
  let dragging = $state(false);
  const hasFile = (e: DragEvent) => [...(e.dataTransfer?.types ?? [])].includes('Files');
  function over(e: DragEvent) {
    if (!hasFile(e)) return;
    e.preventDefault();
    dragging = true;
  }
  function drop(e: DragEvent) {
    if (!hasFile(e)) return;
    e.preventDefault();
    dragging = false;
    const f = [...(e.dataTransfer?.files ?? [])].find((x) => x.type.startsWith('image/'));
    if (f) void upload(f);
    else error = 'Drop a photo: a JPEG or PNG.';
  }
</script>

<svelte:window ondragover={over} ondrop={drop} ondragleave={(e) => { if (!e.relatedTarget) dragging = false; }} />

<div class="spread"><button class="link" onclick={() => history.back()}>‹ Back</button>
  <button class="primary" disabled={busy || !look} onclick={save}>Save</button></div>
<h1>My picture</h1>
{#if look}
  <div class="preview">
    <Avatar {look} {photo} mantra={mantra.trim() || null} size={120} zoom />
    <div class="words">{#if !photo}<strong>{nameOf(look.theme, look.who)}</strong>{/if}
      <!-- A tap on the line under the picture writes my own: my mantra. Emptied, the character's line comes back. -->
      {#if writing}
        <textarea bind:this={field} bind:value={mantra} aria-label="My mantra" maxlength="100" rows="3" enterkeyhint="done"
          placeholder={photo ? 'A few words under your picture' : lineOf(look.theme)}
          onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} onblur={() => (writing = false)}></textarea>
      {:else}
        <button class="line" class:mine={!!mantra.trim()} aria-label="Write my mantra" onclick={write}>
          {shown.slice(0, cut)}<span class="last">{shown.slice(cut)}<Icon name="pencil" size={14} /></span></button>
      {/if}
    </div>
  </div>

  <input bind:this={file} type="file" accept="image/*" hidden onchange={() => upload()} />
  <button class="photo" class:drop={dragging} disabled={busy} onclick={() => file?.click()}>{dragging ? 'Drop your photo here' : photo ? 'Change my photo' : 'Use my own photo'}</button>

  <div class="seg" role="group" aria-label="Woman or man">
    <button class:on={look.who === 'w'} aria-pressed={look.who === 'w'} onclick={() => choose(look!.theme, 'w')}>Woman</button>
    <button class:on={look.who === 'm'} aria-pressed={look.who === 'm'} onclick={() => choose(look!.theme, 'm')}>Man</button>
  </div>

  <div class="grid">
    {#each CHARACTERS as t (t)}
      <button class:on={!photo && look.theme === t} aria-pressed={!photo && look.theme === t} onclick={() => { if (photo || look!.theme !== t) mantra = ''; choose(t, look!.who); }}>
        <Avatar look={lookFor(t, look.who)} size={72} />
        <small>{nameOf(t, look.who).replace(/^The /, '')}</small>
      </button>
    {/each}
  </div>

  <!-- Two lines of 7 equal circles: hair colours; then skin, and previews of hairstyles or beards.
       A man who taps his colour again goes bald; his beard keeps the colour. -->
  {@const man = look.who === 'm'}
  <div class="looks">
    <p class="label" style="grid-column: 1 / -1">{man ? 'Hair and beard colour' : 'Hair colour'}{#if man}<span class="tip">&nbsp;· {look.hair === 'bald' ? 'bald: tap a colour for hair again' : 'tap it again to go bald'}</span>{/if}</p>
    {#each Object.entries(HAIRC) as [k, c] (k)}
      {@const on = look.hairc === k && look.hair !== 'bald'}
      <button class="sw" class:on style="background:{c}" aria-label={`${k} hair`} title={k} aria-pressed={on}
        onclick={() => set(man && on ? { bald: true } : { hairc: k, bald: false })}></button>
    {/each}
    <p class="label" style="grid-column: 1 / 4">Skin</p>
    <p class="label" style="grid-column: 4 / -1">{man ? 'Beard' : 'Hairstyle'}</p>
    {#each SKIN as c, i (c)}<button class="sw" class:on={look.skin === i} style="background:{c}" aria-label={`${SKIN_NAMES[i]} skin`} title={SKIN_NAMES[i]} aria-pressed={look.skin === i} onclick={() => set({ skin: i })}></button>{/each}
    {#each Object.entries(man ? BEARDS : WOMAN_HAIR) as [k, v] (k)}
      {@const on = man ? look.beard === k : look.hair === k}
      <button class="sw pic" class:on aria-pressed={on} aria-label={v} title={v} onclick={() => set(man ? { beard: k } : { hairW: k })}>
        <Avatar look={man ? { ...look, beard: k } : { ...look, hair: k }} size={38} head /></button>
    {/each}
  </div>
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .preview { display: flex; gap: 16px; align-items: center; margin-bottom: 14px; }
  .words { flex: 1; min-width: 0; }
  .line { display: block; width: 100%; margin-top: 4px; padding: 0; background: none; text-align: left; font-weight: 400; font-size: 14px; color: var(--muted); min-height: 0; }
  .line.mine { color: var(--text); }
  .line .last { white-space: nowrap; }
  .line :global(svg) { display: inline-block; margin-left: 6px; vertical-align: -2px; opacity: .6; }
  .words textarea { width: 100%; margin-top: 4px; font: inherit; font-size: 14px; resize: none; }
  .photo { width: 100%; margin-bottom: 14px; }
  .photo.drop { background: #e6efff; box-shadow: 0 0 0 2px #2f6fe0 inset; color: #2f6fe0; }
  .seg { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 14px; }
  .seg button { flex: 1; background: none; color: var(--muted); padding: 8px; }
  .seg button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 6px; }
  .grid button { display: grid; justify-items: center; gap: 4px; background: none; padding: 4px 0; }
  .grid button :global(.avatar) { box-shadow: 0 0 0 3px transparent; }
  .grid button.on :global(.avatar) { box-shadow: 0 0 0 3px #2f6fe0; }
  .grid small { font-size: 12px; line-height: 1.2; color: var(--text); }
  .label { font-size: 13px; color: var(--muted); margin: 16px 0 6px; }
  .looks { display: grid; grid-template-columns: repeat(7, 1fr); row-gap: 6px; align-items: center; justify-items: center; }
  .looks .label { justify-self: start; margin: 10px 0 0; }
  .tip { font-size: 12px; opacity: .8; }
  .looks .sw { width: 38px; height: 38px; min-height: 0; padding: 0; border-radius: 50%; overflow: hidden; }
  .looks .pic { background: var(--field); line-height: 0; }
  .looks .on { box-shadow: 0 0 0 2px var(--text); }
</style>
