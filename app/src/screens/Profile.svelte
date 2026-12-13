<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '../lib/data.svelte.ts';
  import { myProfile, updateProfile, achievementsOf, commentsFor, type Comment, type Profile, type Achievement } from '../lib/social.ts';
  import ExerciseIcon from './ExerciseIcon.svelte';
  import Comments from './Comments.svelte';
  import Nav from './Nav.svelte';

  let profile = $state<Profile | null>(null);
  let name = $state('');
  let isPublic = $state(false);
  let saved = $state('');
  let error = $state('');
  let achievements = $state<Achievement[]>([]);
  let comments = $state<Record<string, Comment[]>>({});

  onMount(async () => {
    try {
      profile = await myProfile();
      name = profile.display_name ?? '';
      isPublic = profile.visibility === 'public';
      achievements = await achievementsOf(profile.id);
      comments = await commentsFor([], achievements.map((a) => a.id));
    } catch (e) {
      error = (e as Error).message;
    }
  });

  async function save() {
    error = '';
    saved = '';
    try {
      await updateProfile({ display_name: name.trim() || null, visibility: isPublic ? 'public' : 'private' });
      saved = 'Saved';
    } catch (e) {
      error = (e as Error).message;
    }
  }

  async function logout() {
    localStorage.clear();
    await supabase.auth.signOut();
  }
</script>

<Nav current="profile" />
<h1>Profile</h1>
{#if profile}
  <label for="name">Name shown to friends</label>
  <input id="name" bind:value={name} maxlength="40" />

  <div class="card">
    <label class="row" style="margin:0;color:var(--text)">
      <input type="checkbox" style="width:auto" bind:checked={isPublic} />
      <strong>Public profile</strong>
    </label>
    {#if isPublic}
      <p class="muted">Everyone in the app can see and comment on your training, notes and achievements, and copy your exercises. Weekly reviews stay private.</p>
    {:else}
      <p class="muted">Only you can see your training.</p>
    {/if}
  </div>
  <div class="row">
    <button class="primary" onclick={save}>Save</button>
    {#if saved}<span class="muted">{saved}</span>{/if}
  </div>

  <div class="spread"><h2>My achievements</h2><button class="link" onclick={() => (location.hash = '/achievement')}>+ Add</button></div>
  {#each achievements as a (a.id)}
    <div class="card">
      <div class="row" style="flex-wrap:nowrap;gap:12px"><ExerciseIcon trophy />
        <div style="flex:1;min-width:0"><strong>{a.name}</strong><div class="muted">{a.style} · {a.date}</div></div>
        <strong>{a.grade}</strong></div>
      {#if a.note}<div class="muted">{a.note}</div>{/if}
      <Comments target={{ achievement_id: a.id }} ownerId={profile.id} myId={profile.id} bind:comments={comments[a.id]} />
    </div>
  {:else}
    <p class="muted">No sends logged yet.</p>
  {/each}

  <h2>Account</h2>
  <button onclick={logout}>Log out</button>
{/if}
{#if error}<p class="error">{error}</p>{/if}
