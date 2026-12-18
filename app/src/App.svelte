<script lang="ts">
  import { screenOf, tap } from './lib/taps.ts';
  import { onMount } from 'svelte';
  import type { Session } from '@supabase/supabase-js';
  import { supabase, outbox } from './lib/data.svelte.ts';
  import Update from './screens/Update.svelte';
  import Login from './screens/Login.svelte';
  import WeekScreen from './screens/Week.svelte';
  import Review from './screens/Review.svelte';
  import Editor from './screens/Editor.svelte';
  import Friends from './screens/Friends.svelte';
  import Person from './screens/Person.svelte';
  import FindPeople from './screens/FindPeople.svelte';
  import Logbook from './screens/Logbook.svelte';
  import PastBlock from './screens/PastBlock.svelte';
  import Program from './screens/Program.svelte';
  import Profile from './screens/Profile.svelte';
  import Exercises from './screens/Exercises.svelte';
  import ExerciseForm from './screens/ExerciseForm.svelte';
  import AchievementForm from './screens/AchievementForm.svelte';
  import Report from './screens/Report.svelte';
  import Reports from './screens/Reports.svelte';
  import Numbers from './screens/Numbers.svelte';
  import Message from './screens/Message.svelte';
  import Picture from './screens/Picture.svelte';
  import NameFirst from './screens/NameFirst.svelte';
  import { myProfile } from './lib/social.ts';

  let session = $state<Session | null>(null);
  let ready = $state(false);
  let route = $state(location.hash.slice(1) || '/');
  // Someone without a name is asked for one once, right after logging in ("Later" isn't asked again on this phone).
  let askName = $state(false);
  const later = (id: string) => `getstrong:name-later:${id}`;
  $effect(() => {
    const id = session?.user.id;
    if (!id || localStorage.getItem(later(id))) return void (askName = false);
    myProfile().then((p) => (askName = !p.display_name?.trim()), () => {});
  });
  function named(name: string | null) {
    if (!name && session) localStorage.setItem(later(session.user.id), '1');
    askName = false;
  }

  // Which screens are opened, signed in (decision 2026-12-18-count-taps): only the screen's name.
  $effect(() => { if (session) tap(screenOf(route)); });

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

<Update />
<main>
  {#if !ready}
    <p class="muted">Loading…</p>
  {:else if !session}
    <Login />
  {:else if askName}
    <NameFirst email={session.user.email ?? ''} ondone={named} />
  {:else if route === '/review'}
    <Review />
  {:else if route.startsWith('/editor')}
    {#key route}<Editor phase={route.split('/')[2]} />{/key}
  {:else if route.startsWith('/exercises')}
    <Exercises tab={route === '/exercises/app' ? 'app' : route === '/exercises/community' ? 'community' : 'mine'} />
  {:else if route.startsWith('/exercise/')}
    {#key route}<ExerciseForm id={route.slice('/exercise/'.length)} />{/key}
  {:else if route === '/program'}
    <Program />
  {:else if route.startsWith('/logbook/block/')}
    {@const [id, week] = route.slice('/logbook/block/'.length).split('/')}
    {#key route}<PastBlock {id} week={Number(week) || undefined} />{/key}
  {:else if route.startsWith('/logbook')}
    {#key route}<Logbook tab={route === '/logbook/programs' ? 'programs' : 'calendar'} />{/key}
  {:else if route === '/friends/find'}
    <FindPeople />
  {:else if route.startsWith('/friends')}
    {#key route}<Friends tab={route === '/friends/list' ? 'list' : route === '/friends/stokes' ? 'stokes' : 'feed'} />{/key}
  {:else if route.startsWith('/person/')}
    {#key route}<Person id={route.slice('/person/'.length)} />{/key}
  {:else if route === '/profile'}
    <Profile />
  {:else if route === '/report'}
    <Report />
  {:else if route === '/picture'}
    <Picture />
  {:else if route === '/message'}
    <Message />
  {:else if route === '/reports'}
    <Reports />
  {:else if route === '/numbers'}
    <Numbers />
  {:else if route === '/achievement'}
    <AchievementForm />
  {:else}
    <WeekScreen />
  {/if}
</main>
