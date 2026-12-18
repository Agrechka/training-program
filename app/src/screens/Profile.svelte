<script lang="ts">
  import { onMount } from 'svelte';
  import { myProfile, nameTaken, updateProfile, achievementsOf, commentsFor, type Comment, type Profile, type Achievement } from '../lib/social.ts';
  import Account from './Account.svelte';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import Contact from './Contact.svelte';
  import Comments from './Comments.svelte';
  import DeleteAchievement from './DeleteAchievement.svelte';
  import Nav from './Nav.svelte';
  import Avatar from './Avatar.svelte';
  import Mantra from './Mantra.svelte';
  import Icon from './Icon.svelte';
  import { loadPictures } from '../lib/pictures.svelte.ts';

  let profile = $state<Profile | null>(null);
  let name = $state('');
  let isPublic = $state(false);
  let saved = $state<'' | 'name' | 'who'>('');
  let nameError = $state('');
  let goingPublic = $state(false);
  let error = $state('');
  let achievements = $state<Achievement[]>([]);
  let comments = $state<Record<string, Comment[]>>({});

  // Closing the app while still typing doesn't leave the field, so save then too.
  onMount(() => {
    const leaving = () => { if (document.visibilityState === 'hidden') void saveName(); };
    document.addEventListener('visibilitychange', leaving);
    return () => document.removeEventListener('visibilitychange', leaving);
  });
  onMount(async () => {
    try {
      profile = await myProfile();
      name = profile.display_name ?? '';
      isPublic = profile.visibility === 'public';
      void loadPictures([profile.id]);
      achievements = await achievementsOf(profile.id);
      comments = await commentsFor([], achievements.map((a) => a.id));
    } catch (e) {
      error = (e as Error).message;
    }
  });

  const still = () => (profile?.display_name ? ` Your name is still ${profile.display_name}.` : '');
  const TAKEN = 'This name is taken. Try another one.';

  // While typing: say at once if the name is taken, and save it after a pause if it's free.
  let pause: ReturnType<typeof setTimeout> | undefined;
  function typing() {
    saved = '';
    nameError = '';
    clearTimeout(pause);
    const typed = name;
    if (typed.trim()) pause = setTimeout(async () => {
      const taken = await nameTaken(typed);
      if (typed !== name) return;
      if (taken) nameError = TAKEN + still();
      else pause = setTimeout(saveName, 700);
    }, 250);
  }

  // One at a time, so an older name never lands after a newer one.
  let queue = Promise.resolve();
  const saveName = () => { clearTimeout(pause); return (queue = queue.then(storeName)); };
  async function storeName() {
    const next = name.trim() || null;
    if (!profile || next === (profile.display_name ?? null)) return;
    try {
      await updateProfile({ display_name: next });
      profile.display_name = next;
      if ((name.trim() || null) === next) { nameError = ''; saved = 'name'; }
    } catch (e) {
      if ((name.trim() || null) !== next) return;
      const code = (e as { code?: string }).code;
      nameError = (code === '23505' ? TAKEN
        : code === '23514' ? 'Use at least one letter or number, and 40 characters at most.'
        : 'Not saved. Check your connection and try again.') + still();
    }
  }
  async function setPublic(v: boolean) {
    goingPublic = false;
    if (v === isPublic) return;
    error = '';
    saved = '';
    try {
      await updateProfile({ visibility: v ? 'public' : 'private' });
      isPublic = v;
      saved = 'who';
    } catch {
      error = 'Not saved. Check your connection and try again.';
    }
  }
</script>

<Nav current="profile" />
<h1>Profile</h1>
{#if profile}
  <div class="me">
    <button class="pic" onclick={() => (location.hash = '/picture')} aria-label="Change my picture">
      <Avatar id={profile.id} size={84} /><span class="pen"><Icon name="pencil" size={15} /></span></button>
    <div class="words"><Mantra id={profile.id} edit /></div>
  </div>
  <label for="name">My name</label>
  <input id="name" bind:value={name} maxlength="40" autocomplete="off" enterkeyhint="done" oninput={typing} onchange={saveName}
    onkeydown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} />
  {#if nameError}<p class="error" role="alert">{nameError}</p>{:else if saved === 'name'}<p class="muted" role="status">Saved</p>{/if}

  <p class="label" id="who">Who can see my training?</p>
  <div class="choice" role="group" aria-labelledby="who">
    <button class:on={!isPublic} aria-pressed={!isPublic} onclick={() => setPublic(false)}><strong>Private</strong><span class="muted">Only my friends</span></button>
    <button class:on={isPublic} aria-pressed={isPublic} onclick={() => (goingPublic = !isPublic)}><strong>Public</strong><span class="muted">Everyone in the app</span></button>
  </div>
  {#if goingPublic}
    <p>Let everyone in the app see your training, notes and achievements, and find you under “Find climbers”?</p>
    <div class="row"><button class="primary" onclick={() => setPublic(true)}>Make public</button><button class="link" onclick={() => (goingPublic = false)}>Keep private</button></div>
  {/if}
  <p class="muted">{isPublic ? 'Everyone except people you block' : 'Only your friends'} can see and comment on your training, notes and achievements, and copy your exercises. Your weekly reviews stay yours. Anyone can find your name to ask to be your friend.</p>
  {#if saved === 'who'}<p class="muted" role="status">Saved</p>{/if}

  <div class="spread"><h2>My achievements</h2><button class="link" onclick={() => (location.hash = '/achievement')}>+ Add</button></div>
  {#each achievements as a (a.id)}
    <div class="card">
      <DeleteAchievement {a} ondeleted={() => (achievements = achievements.filter((s) => s.id !== a.id))}>
      <div class="row" style="flex-wrap:nowrap;gap:12px"><ExerciseIcon trophy />
        <div style="flex:1;min-width:0"><strong>{a.name}</strong><div class="muted">{a.style} · {a.date}</div></div>
        <strong style="align-self:flex-start">{a.grade}</strong></div>
      {#if a.note}<div class="muted" style="padding-right:32px;margin-top:6px">{a.note}</div>{/if}
      </DeleteAchievement>
      <Comments target={{ achievement_id: a.id }} ownerId={profile.id} myId={profile.id} bind:comments={comments[a.id]} />
    </div>
  {:else}
    <p class="muted">No sends logged yet.</p>
  {/each}

  <Contact />
  <Account />
{/if}
{#if error}<p class="error">{error}</p>{/if}

<style>
  .me { display: flex; align-items: center; gap: 14px; margin-bottom: 8px; }
  .pic { position: relative; flex: none; background: none; padding: 0; min-height: 0; line-height: 0; }
  .pen { position: absolute; right: -2px; bottom: -2px; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: var(--card); box-shadow: var(--shadow); color: var(--text); }
  .words { flex: 1; min-width: 0; }
  .label { font-size: 13px; color: var(--muted); margin: 14px 0 6px; }
  .choice { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .choice button { display: grid; gap: 2px; padding: 14px; text-align: left; background: var(--card); box-shadow: var(--shadow); border-radius: 18px; }
  .choice button.on { box-shadow: 0 0 0 2px var(--text); }
</style>
