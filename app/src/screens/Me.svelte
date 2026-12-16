<script lang="ts">
  // Top of the home page: my picture, name and mantra. A tap opens Profile; without a name, it asks for one.
  import { onMount } from 'svelte';
  import { myProfile } from '../lib/social.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import Avatar from './Avatar.svelte';
  import Mantra from './Mantra.svelte';

  let id = $state('');
  let name = $state<string | null>(null);
  onMount(() => {
    myProfile().then(async (p) => { id = p.id; name = p.display_name?.trim() || null; await loadPictures([p.id]); }, () => {});
  });
</script>

{#if id}
  <button class="me" onclick={() => (location.hash = '/profile')}>
    <Avatar {id} size={56} />
    <span class="who"><strong>{name ?? 'Climber'}</strong>
      {#if name}<Mantra {id} lines={2} />{:else}<span class="nudge">Add your name ›</span>{/if}</span>
  </button>
{/if}

<style>
  .me { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; margin: 0 0 12px; padding: 0; background: none; text-align: left; color: var(--text); }
  .who { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; flex: 1; font-weight: 400; }
  .who strong { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); text-decoration: underline; text-underline-offset: 2px; }
</style>
