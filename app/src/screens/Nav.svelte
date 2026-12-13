<script lang="ts">
  import Icon from './Icon.svelte';
  let { current }: { current: 'week' | 'logbook' | 'exercises' | 'friends' | 'profile' } = $props();
  const tabs = [
    { id: 'week', label: 'My week', path: '/', icon: 'home' },
    { id: 'exercises', label: 'Exercises', path: '/exercises', icon: 'barbell' },
    { id: 'add', label: 'Add achievement', path: '/achievement', icon: 'trophy' },
    { id: 'friends', label: 'Friends', path: '/friends', icon: 'users' },
    { id: 'profile', label: 'Profile', path: '/profile', icon: 'user' },
    { id: 'logbook', label: 'LogBook', path: '/logbook', icon: 'calendar' },
  ] as const;
</script>

<nav>
  <div>
    {#each tabs as t}
      <button class:on={current === t.id} class:add={t.id === 'add'} aria-label={t.label} title={t.label}
        aria-current={current === t.id ? 'page' : undefined} onclick={() => (location.hash = t.path)}><Icon name={t.icon} /></button>
    {/each}
  </div>
</nav>

<style>
  nav { position: fixed; z-index: 5; left: 0; right: 0; bottom: 0; background: #fff; border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
  div { max-width: 480px; margin: 0 auto; display: flex; justify-content: space-around; align-items: center; height: 68px; }
  button { background: none; width: 48px; height: 48px; padding: 0; display: grid; place-items: center; color: var(--muted); }
  button.on { color: var(--text); background: var(--field); }
  button.add { background: var(--text); color: #fff; border-radius: 50%; width: 54px; height: 54px; }
</style>
