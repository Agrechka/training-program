<script lang="ts">
  // Top of the home page: my picture and name, a tap from Profile. Until both are mine, it says so.
  import { onMount } from 'svelte';
  import { myProfile } from '../lib/social.ts';
  import { loadPictures, pictures } from '../lib/pictures.svelte.ts';
  import Avatar from './Avatar.svelte';

  let id = $state('');
  let name = $state<string | null>(null);
  onMount(() => {
    myProfile().then(async (p) => { id = p.id; name = p.display_name?.trim() || null; await loadPictures([p.id]); }, () => {});
  });
  const chosen = $derived(id ? pictures[id]?.chosen : true);
  const nudge = $derived(!name ? (chosen ? 'Add your name' : 'Add your name and picture') : chosen ? '' : 'Choose your picture');
</script>

{#if id}
  <button class="me" onclick={() => (location.hash = nudge === 'Choose your picture' ? '/picture' : '/profile')}
    aria-label={nudge || 'My profile'}>
    <Avatar {id} size={36} />
    <span class="who"><strong>{name ?? 'Climber'}</strong>{#if nudge}<span class="nudge">{nudge} ›</span>{/if}</span>
  </button>
{/if}

<style>
  .me { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; margin: 0 0 12px; padding: 0; background: none; text-align: left; color: var(--text); }
  .who { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; }
  .who strong { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); text-decoration: underline; text-underline-offset: 2px; }
</style>
