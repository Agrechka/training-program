<script lang="ts">
  let { current }: { current: 'week' | 'exercises' | 'friends' | 'profile' } = $props();
  const tabs = [
    { id: 'week', label: 'My week', path: '/' },
    { id: 'exercises', label: 'Exercises', path: '/exercises' },
    { id: 'friends', label: 'Friends', path: '/friends' },
    { id: 'profile', label: 'Profile', path: '/profile' },
  ] as const;
</script>

<nav class="row">
  {#each tabs as t}
    <button class:on={current === t.id} onclick={() => (location.hash = t.path)}>{t.label}</button>
  {/each}
</nav>

<style>
  nav { margin-bottom: 10px; gap: 6px; }
  nav button { flex: 1; min-height: 34px; padding: 6px; font-size: 14px; }
  nav button.on { background: var(--accent); color: #1a1a1a; font-weight: 600; }
</style>
