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

  // Choosing a character or woman/man starts from that character's own look, keeping the skin.
  const choose = (theme: string, who: 'w' | 'm') => { look = preset(theme, who, look?.skin ?? 0); photo = null; };
  const set = (p: Partial<Look>) => { if (look) { look = { ...look, ...p }; photo = null; } };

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
  async function upload() {
    const f = file?.files?.[0];
    if (!f) return;
    busy = true;
    error = '';
    try {
      await savePhoto(f);
      location.hash = '/profile';
    } catch (e) {
      error = (e as Error).message.includes('image') ? (e as Error).message : 'Not saved. Check your connection and try again.';
    }
    busy = false;
    file!.value = '';
  }
</script>

<div class="spread"><button class="link" onclick={() => history.back()}>‹ Back</button>
  <button class="primary" disabled={busy || !look} onclick={save}>Save</button></div>
<h1>My picture</h1>
{#if look}
  <div class="preview">
    {#if photo}<img src={photo} alt="Me" />{:else}<Avatar {look} size={120} />{/if}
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

  <input bind:this={file} type="file" accept="image/*" hidden onchange={upload} />
  <button class="photo" disabled={busy} onclick={() => file?.click()}>{photo ? 'Change my photo' : 'Use my own photo'}</button>

  <div class="seg" role="group" aria-label="Woman or man">
    <button class:on={look.who === 'w'} aria-pressed={look.who === 'w'} onclick={() => choose(look!.theme, 'w')}>Woman</button>
    <button class:on={look.who === 'm'} aria-pressed={look.who === 'm'} onclick={() => choose(look!.theme, 'm')}>Man</button>
  </div>

  <div class="grid">
    {#each CHARACTERS as t (t)}
      <button class:on={!photo && look.theme === t} aria-pressed={!photo && look.theme === t} onclick={() => choose(t, look!.who)}>
        <Avatar look={preset(t, look.who, look.skin)} size={72} />
        <small>{nameOf(t, look.who).replace(/^The /, '')}</small>
      </button>
    {/each}
  </div>

  <p class="label">Skin</p>
  <div class="chips">{#each SKIN as c, i (c)}<button class="sw" class:on={look.skin === i} style="background:{c}" aria-label={SKIN_NAMES[i]} aria-pressed={look.skin === i} onclick={() => set({ skin: i })}></button>{/each}</div>
  <p class="label">{look.who === 'm' ? 'Hair and beard colour' : 'Hair colour'}</p>
  <div class="chips">
    {#each Object.entries(HAIRC) as [k, c] (k)}<button class="sw" class:on={look.hairc === k && look.hair !== 'bald'} style="background:{c}" aria-label={k} aria-pressed={look.hairc === k}
      onclick={() => set({ hairc: k, hair: look!.hair === 'bald' ? preset(look!.theme, look!.who).hair : look!.hair })}></button>{/each}
    {#if look.who === 'm'}<button class:on={look.hair === 'bald'} aria-pressed={look.hair === 'bald'}
      onclick={() => set({ hair: look!.hair === 'bald' ? preset(look!.theme, 'm').hair : 'bald' })}>Bald</button>{/if}
  </div>
  {#if look.who === 'w'}
    <p class="label">Hairstyle</p>
    <div class="chips">{#each Object.entries(WOMAN_HAIR) as [k, v] (k)}<button class:on={look.hair === k} aria-pressed={look.hair === k} onclick={() => set({ hair: k })}>{v}</button>{/each}</div>
  {:else}
    <p class="label">Beard</p>
    <div class="chips">{#each Object.entries(BEARDS) as [k, v] (k)}<button class:on={look.beard === k} aria-pressed={look.beard === k} onclick={() => set({ beard: k })}>{v}</button>{/each}</div>
  {/if}
{/if}
{#if error}<p class="error" role="alert">{error}</p>{/if}

<style>
  .preview { display: flex; gap: 16px; align-items: center; margin-bottom: 14px; }
  .preview img { width: 120px; height: 120px; border-radius: 50%; object-fit: cover; }
  .words { flex: 1; min-width: 0; }
  .line { display: block; width: 100%; margin-top: 4px; padding: 0; background: none; text-align: left; font-weight: 400; font-size: 14px; color: var(--muted); min-height: 0; }
  .line.mine { color: var(--text); }
  .line .last { white-space: nowrap; }
  .line :global(svg) { display: inline-block; margin-left: 6px; vertical-align: -2px; opacity: .6; }
  .words textarea { width: 100%; margin-top: 4px; font: inherit; font-size: 14px; resize: none; }
  .photo { width: 100%; margin-bottom: 14px; }
  .seg { display: flex; background: var(--field); border-radius: 14px; padding: 4px; margin-bottom: 14px; }
  .seg button { flex: 1; background: none; color: var(--muted); padding: 8px; }
  .seg button.on { background: #fff; color: var(--text); box-shadow: var(--shadow); }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px 6px; }
  .grid button { display: grid; justify-items: center; gap: 4px; background: none; padding: 4px 0; }
  .grid button :global(.avatar) { box-shadow: 0 0 0 3px transparent; }
  .grid button.on :global(.avatar) { box-shadow: 0 0 0 3px #2f6fe0; }
  .grid small { font-size: 12px; line-height: 1.2; color: var(--text); }
  .label { font-size: 13px; color: var(--muted); margin: 16px 0 6px; }
  .chips { display: flex; flex-wrap: wrap; gap: 8px; }
  .chips button { padding: 6px 12px; background: var(--card); box-shadow: var(--shadow); color: var(--text); }
  .chips button.on { box-shadow: 0 0 0 2px var(--text); }
  .chips .sw { width: 40px; height: 40px; min-height: 0; flex: none; padding: 0; border-radius: 50%; }
</style>
