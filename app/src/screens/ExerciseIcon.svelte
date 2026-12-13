<script lang="ts">
  import { EXERCISE_ICONS, UI_ICONS } from '../lib/icons.ts';
  import { lookOf, type Look } from '../lib/look.ts';

  let { of, trophy = false, size = 48 }: { of?: Look; trophy?: boolean; size?: number } = $props();
  const look = $derived(trophy ? { icon: '', color: 'yellow' } : lookOf(of ?? {}));
</script>

<!-- Only constants from icons.ts reach @html; lookOf() never returns an unknown key. -->
<span style={`background:var(--${look.color});width:${size}px;height:${size}px;border-radius:${size * 0.28}px`} aria-hidden="true">
  <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75"
    stroke-linecap="round" stroke-linejoin="round">{@html trophy ? UI_ICONS.trophy : EXERCISE_ICONS[look.icon].svg}</svg>
</span>

<style>span { display: grid; place-items: center; flex: none; color: #17181c; }</style>
