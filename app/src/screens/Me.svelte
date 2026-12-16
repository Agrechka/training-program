<script lang="ts">
  // Top of the home page: "Welcome back", my picture on the right (a tap shows it big; changes are made in
  // Profile), and the line of the day under it.
  import { onMount } from 'svelte';
  import { myProfile } from '../lib/social.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import { todaysQuote } from '../lib/quote.ts';
  import Avatar from './Avatar.svelte';

  let id = $state('');
  let name = $state<string | null>(null);
  let quote = $state<string | null>(null);
  onMount(() => {
    todaysQuote().then((q) => (quote = q), () => {});
    myProfile().then(async (p) => { id = p.id; name = p.display_name?.trim() || null; await loadPictures([p.id]); }, () => {});
  });
</script>

{#if id}
  <div class="me">
    <div class="hi"><strong>Welcome back{name ? `, ${name}` : ''}</strong>
      {#if !name}<span class="nudge">Add your name in Profile</span>{/if}</div>
    <Avatar {id} size={40} zoom name={name ?? 'Climber'} />
  </div>
  {#if quote}<p class="quote">{quote}</p>{/if}
{/if}

<style>
  .me { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 12px; }
  .hi { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
  .hi strong { font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); }
  .me:has(+ .quote) { margin-bottom: 16px; }
  .quote { margin: 0 0 20px; padding: 0 18px; text-align: center; font-size: 15px; font-weight: 500; line-height: 1.5; color: var(--text); }
  .quote::before { content: '\201C'; display: block; margin-bottom: -2px; font: 700 40px/0.9 Georgia, serif; color: var(--gold); }
</style>
