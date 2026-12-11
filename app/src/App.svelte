<script lang="ts">
  import { onMount } from 'svelte';
  import type { Session } from '@supabase/supabase-js';
  import { supabase, outbox } from './lib/data.svelte.ts';
  import Login from './screens/Login.svelte';
  import WeekScreen from './screens/Week.svelte';
  import Review from './screens/Review.svelte';
  import Editor from './screens/Editor.svelte';

  let session = $state<Session | null>(null);
  let ready = $state(false);
  let route = $state(location.hash.slice(1) || '/');

  onMount(() => {
    supabase.auth.getSession().then(({ data }) => {
      session = data.session;
      ready = true;
      if (session) void outbox.flush();
    });
    const { data } = supabase.auth.onAuthStateChange((_e, s) => (session = s));
    const onHash = () => (route = location.hash.slice(1) || '/');
    window.addEventListener('hashchange', onHash);
    return () => {
      data.subscription.unsubscribe();
      window.removeEventListener('hashchange', onHash);
    };
  });
</script>

<main>
  {#if !ready}
    <p class="muted">Loading…</p>
  {:else if !session}
    <Login />
  {:else if route === '/review'}
    <Review />
  {:else if route.startsWith('/editor')}
    <Editor />
  {:else}
    <WeekScreen />
  {/if}
</main>
