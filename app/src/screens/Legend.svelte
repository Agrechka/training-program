<script lang="ts">
  // What the colours mean.
  import { GROUP_LABEL, GROUPS } from 'coach-core';
  import { colorOf } from '../lib/look.ts';
</script>

<ul aria-label="Colours">{#each GROUPS as g}<li><span style={`background:var(--${colorOf(g)})`}></span>{GROUP_LABEL[g]}</li>{/each}</ul>

<style>
  ul { list-style: none; margin: 0 0 14px; padding: 0; display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); }
  li { display: flex; align-items: center; gap: 6px; }
  span { width: 10px; height: 10px; border-radius: 50%; }
</style>
