<script lang="ts">
  // Top of the home page: my picture, name and mantra. A tap on the picture shows it big; changes are made in Profile.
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
  <div class="me">
    <Avatar {id} size={56} zoom name={name ?? 'Climber'} />
    <div class="who"><strong>{name ?? 'Climber'}</strong>
      {#if name}<Mantra {id} lines={2} />{:else}<span class="nudge">Add your name in Profile</span>{/if}</div>
  </div>
{/if}

<style>
  .me { display: flex; align-items: center; gap: 12px; width: 100%; margin: 0 0 12px; color: var(--text); }
  .who { display: flex; flex-direction: column; line-height: 1.25; min-width: 0; flex: 1; font-weight: 400; }
  .who strong { font-size: 15px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); }
</style>
