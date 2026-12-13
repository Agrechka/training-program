<script lang="ts">
  import { imageUrl } from '../lib/library.ts';

  let { name, description, image_path }: { name: string; description?: string | null; image_path?: string | null } = $props();
  let url = $state<string | null>(null);

  $effect(() => {
    const path = image_path;
    url = null;
    if (path) void imageUrl(path).then((u) => { if (path === image_path) url = u; });
  });
</script>

{#if description}<p class="desc">{description}</p>{/if}
{#if url}<img src={url} alt={`How to do ${name}`} loading="lazy" />{/if}

<style>
  .desc { white-space: pre-wrap; overflow-wrap: anywhere; margin: 6px 0; font-size: 15px; }
  img { display: block; max-width: 100%; max-height: 240px; border-radius: 10px; margin: 8px 0; }
</style>
