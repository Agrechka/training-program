<script lang="ts">
  // Top of the home page: "Welcome back", and my picture on the right. A tap shows it big; changes are made in Profile.
  import { onMount } from 'svelte';
  import { myProfile } from '../lib/social.ts';
  import { loadPictures } from '../lib/pictures.svelte.ts';
  import Avatar from './Avatar.svelte';

  let id = $state('');
  let name = $state<string | null>(null);
  onMount(() => {
    myProfile().then(async (p) => { id = p.id; name = p.display_name?.trim() || null; await loadPictures([p.id]); }, () => {});
  });
</script>

{#if id}
  <div class="me">
    <div class="hi"><strong>Welcome back{name ? `, ${name}` : ''}</strong>
      {#if !name}<span class="nudge">Add your name in Profile</span>{/if}</div>
    <Avatar {id} size={40} zoom name={name ?? 'Climber'} />
  </div>
{/if}

<style>
  .me { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 0 0 12px; }
  .hi { display: flex; flex-direction: column; min-width: 0; line-height: 1.3; }
  .hi strong { font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nudge { font-size: 13px; color: var(--muted); }
</style>
