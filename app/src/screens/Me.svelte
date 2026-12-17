<script lang="ts">
  // Top of the home page: "Welcome back", my picture on the right (a tap shows it big; changes are made in
  // Profile), and the line of the day under it, sized so its lines are full.
  import { onMount } from 'svelte';
  import { myProfile } from '../lib/social.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import { fitText } from '../lib/fit-text.ts';
  import { todaysQuote } from '../lib/quote.ts';
  import Avatar from './Avatar.svelte';

  let id = $state('');
  let name = $state<string | null>(null);
  let quote = $state<string | null>(null);
  let room = $state(0);
  let pen: CanvasRenderingContext2D | null = null;
  /** The width of a text at 1 px, in the quote's own letters. */
  function measure(s: string): number {
    pen ??= document.createElement('canvas').getContext('2d')!;
    pen.font = `500 100px ${getComputedStyle(document.body).fontFamily}`;
    return pen.measureText(s).width / 100;
  }
  const fit = $derived(quote && room ? fitText(quote, room, measure) : null);
  onMount(() => {
    void (async () => {
      const q = await todaysQuote();
      // Measured with the real letters, not the ones shown while they load.
      await document.fonts.load(`500 15px ${getComputedStyle(document.body).fontFamily}`).catch(() => {});
      quote = q;
    })().catch(() => {});
    myProfile().then(async (p) => { id = p.id; name = p.display_name?.trim() || null; await loadPictures([p.id]); }, () => {});
  });
</script>

{#if id}
  <div class="me">
    <div class="hi"><strong>Welcome back{name ? `, ${name}` : ''}</strong>
      {#if !name}<span class="nudge">Add your name in Profile</span>{/if}</div>
    <Avatar {id} size={40} zoom name={name ?? 'Climber'} />
  </div>
  {#if quote}<p class="quote"><span class="room" bind:clientWidth={room} style:font-size={fit && `${fit.size}px`}>{#if fit}{#each fit.lines as line}<span class="line">{line}{' '}</span>{/each}{:else}{quote}{/if}</span></p>{/if}
{/if}

<style>
  .me { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 12px; }
  .hi { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
  .hi strong { font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); }
  .me:has(+ .quote) { margin-bottom: 16px; }
  .quote { margin: 0 0 20px; padding: 0 18px; text-align: center; font-size: 15px; font-weight: 500; line-height: 1.5; color: var(--text); }
  .room { display: block; overflow-x: clip; } /* while a window gets narrower */
  .line { display: block; white-space: nowrap; }
  .quote::before { content: '\201C'; display: block; margin-bottom: -2px; font: 700 40px/0.9 Georgia, serif; color: var(--gold); }
</style>
