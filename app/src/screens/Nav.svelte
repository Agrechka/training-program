<script lang="ts">
  import { onMount } from 'svelte';
  import { refreshRequests, requests } from '../lib/friends.svelte.ts';
  import { news, refreshNews } from '../lib/news.svelte.ts';
  import Icon from './Icon.svelte';
  let { current }: { current: 'week' | 'logbook' | 'exercises' | 'friends' | 'profile' } = $props();
  const tabs = [
    { id: 'week', label: 'My week', path: '/', icon: 'home' },
    { id: 'logbook', label: 'LogBook', path: '/logbook', icon: 'calendar' },
    { id: 'exercises', label: 'Exercises', path: '/exercises', icon: 'barbell' },
    { id: 'friends', label: 'Friends', path: '/friends', icon: 'users' },
    { id: 'profile', label: 'Profile', path: '/profile', icon: 'user' },
  ] as const;
  function refresh() {
    if (document.visibilityState !== 'visible') return;
    void refreshRequests().catch(() => {});
    void refreshNews().catch(() => {});
  }
  onMount(refresh);
</script>

<!-- Also when coming back to the app: phones keep it open in the background. -->
<svelte:document onvisibilitychange={refresh} />

<nav>
  <div>
    {#each tabs as t}
      <button class:on={current === t.id} aria-label={t.label} title={t.label}
        aria-current={current === t.id ? 'page' : undefined} onclick={() => (location.hash = t.path)}><Icon name={t.icon} />{#if t.id === 'friends' && (requests.count || news.stokes)}<span class="dot" data-testid="news"></span>{/if}</button>
    {/each}
  </div>
</nav>

<style>
  nav { position: fixed; z-index: 5; left: 0; right: 0; bottom: 0; background: #fff; border-top: 1px solid var(--line); padding-bottom: env(safe-area-inset-bottom); }
  div { max-width: 480px; margin: 0 auto; display: flex; justify-content: space-around; align-items: center; height: 68px; }
  .dot { position: absolute; top: 8px; right: 8px; width: 10px; height: 10px; border-radius: 50%; background: #c62f2f; box-shadow: 0 0 0 2px #fff; }
  button { position: relative; background: none; width: 48px; height: 48px; padding: 0; display: grid; place-items: center; color: var(--muted); }
  button.on { color: var(--text); background: var(--field); }
</style>
