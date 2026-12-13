<script lang="ts">
  import { UI_ICONS } from '../lib/icons.ts';
  let { name, size = 22 }: { name: keyof typeof UI_ICONS; size?: number } = $props();
</script>

<!-- Only constants from icons.ts reach @html. -->
<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{@html UI_ICONS[name]}</svg>

<style>svg { display: block; flex: none; }</style>
