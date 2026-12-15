<script lang="ts">
  import { lineOf, nameOf, svg, type Look } from '../lib/avatar.ts';
  import { pictureOf } from '../lib/pictures.svelte.ts';

  /** Someone's picture, or a given look (the picker). With zoom, a tap shows it full screen. */
  let { id = '', look, size = 44, zoom = false, name = '' }: { id?: string; look?: Look; size?: number; zoom?: boolean; name?: string } = $props();
  const pic = $derived(look ? { look, photo: null, mantra: null } : pictureOf(id));
  let big = $state(false);
  let close = $state<HTMLButtonElement>();
  $effect(() => { if (big) close?.focus(); });
</script>

{#snippet face(px: number)}
  <span class="avatar" style="width:{px}px;height:{px}px" aria-hidden="true">
    {#if pic.photo}<img src={pic.photo} alt="" />{:else}{@html svg(pic.look)}{/if}
  </span>
{/snippet}

{#if zoom}
  <button class="zoom" aria-label={name ? `See ${name}’s picture` : 'See the picture'} onclick={(e) => { e.stopPropagation(); big = true; }}>{@render face(size)}</button>
{:else}
  {@render face(size)}
{/if}

{#if big}
  <div class="full" role="dialog" aria-modal="true" aria-label={name || 'Picture'} tabindex="-1"
    onclick={() => (big = false)} onkeydown={(e) => { if (e.key === 'Escape') big = false; }}>
    <div class="pic">{@render face(Math.min(innerWidth, innerHeight) * 0.82)}</div>
    {#if name}<strong>{name}</strong>{/if}
    {#if !pic.photo}<span class="char">{nameOf(pic.look.theme, pic.look.who)}</span>{/if}
    {#if pic.mantra || !pic.photo}<span class="line">{pic.mantra ?? lineOf(pic.look.theme)}</span>{/if}
    <button bind:this={close} class="x" aria-label="Close">✕</button>
  </div>
{/if}

<style>
  .avatar { display: inline-block; flex: none; border-radius: 50%; overflow: hidden; background: var(--field); }
  .avatar :global(svg), img { display: block; width: 100%; height: 100%; object-fit: cover; }
  .zoom { background: none; padding: 0; min-height: 0; border-radius: 50%; flex: none; line-height: 0; }
  .full { position: fixed; inset: 0; z-index: 100; background: #15161b; color: #fff; display: flex; flex-direction: column;
          align-items: center; justify-content: center; gap: 6px; padding: 24px; text-align: center; }
  .full .pic { margin-bottom: 12px; }
  .full strong { font-size: 22px; }
  .char { font-weight: 600; opacity: .9; }
  .line { max-width: 340px; opacity: .75; font-size: 15px; }
  .x { position: absolute; top: max(14px, env(safe-area-inset-top)); right: 14px; background: rgba(255, 255, 255, .14); color: #fff;
       width: 44px; height: 44px; border-radius: 50%; padding: 0; font-size: 18px; }
</style>
