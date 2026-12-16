<script lang="ts">
  // The line under someone's picture: their mantra, or their character's line. Mine can be edited where it's shown.
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { lineOf } from '../lib/avatar.ts';
  import { pictureOf, saveMantra } from '../lib/pictures.svelte.ts';

  let { id, edit = false, lines = 0 }: { id: string; edit?: boolean; /** Cut after this many lines; 0 shows it all. */ lines?: number } = $props();
  const pic = $derived(pictureOf(id));
  const line = $derived(pic.mantra ?? (pic.photo ? '' : lineOf(pic.look.theme)));

  let writing = $state(false);
  let text = $state('');
  let field = $state<HTMLTextAreaElement>();
  let error = $state('');
  async function write() { text = pic.mantra ?? ''; writing = true; await tick(); field?.focus(); }
  async function done() {
    writing = false;
    if ((text.trim() || null) === (pic.mantra ?? null)) return;
    try { error = ''; await saveMantra(text); } catch { error = 'Not saved. Check your connection and try again.'; }
  }
  // The pencil stays with the last word, never alone on a line.
  const shown = $derived(line || 'Write your mantra');
  const cut = $derived(shown.lastIndexOf(' ') + 1);
</script>

{#if edit}
  {#if writing}
    <textarea bind:this={field} bind:value={text} aria-label="My mantra" maxlength="100" rows="3" enterkeyhint="done"
      placeholder={pic.photo ? 'A few words under your picture' : lineOf(pic.look.theme)}
      onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} onblur={done}></textarea>
  {:else}
    <button class="line" class:mine={!!pic.mantra} aria-label="Write my mantra" onclick={write}>
      {shown.slice(0, cut)}<span class="last">{shown.slice(cut)}<Icon name="pencil" size={14} /></span></button>
  {/if}
  {#if error}<p class="error" role="alert">{error}</p>{/if}
{:else if line}
  <p class="line" class:mine={!!pic.mantra} style={lines ? `-webkit-line-clamp:${lines}` : ''} class:clamp={!!lines}>{line}</p>
{/if}

<style>
  .line { display: block; width: 100%; margin: 2px 0 0; padding: 0; background: none; text-align: left; font-weight: 400; font-size: 14px; line-height: 1.35; color: var(--muted); min-height: 0; }
  .line.mine { color: var(--text); }
  .clamp { display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  .last { white-space: nowrap; }
  .line :global(svg) { display: inline-block; margin-left: 6px; vertical-align: -2px; opacity: .6; }
  textarea { width: 100%; font-size: 14px; }
</style>
