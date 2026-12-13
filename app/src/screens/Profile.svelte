<script lang="ts">
  import { onMount } from 'svelte';
  import { supabase } from '../lib/data.svelte.ts';
  import { myProfile, updateProfile, achievementsOf, type Profile, type Achievement } from '../lib/social.ts';
  import Nav from './Nav.svelte';

  let profile = $state<Profile | null>(null);
  let name = $state('');
  let isPublic = $state(false);
  let saved = $state('');
  let error = $state('');
  let achievements = $state<Achievement[]>([]);

  onMount(async () => {
    try {
      profile = await myProfile();
      name = profile.display_name ?? '';
      isPublic = profile.visibility === 'public';
      achievements = await achievementsOf(profile.id);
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
      <p class="muted">Everyone in the app (only people invited) can see your block, goal, weekly exercises, logs, notes and achievements, and comment on them. They can also search your exercises, and copy them with their description and image. Your weekly reviews stay private.</p>
    {:else}
      <p class="muted">Private: nobody else sees your plan, logs, exercises or achievements, nobody can comment on them, and you don’t appear in the Friends feed. You can still see and comment on public friends.</p>
    {/if}
  </div>
  <div class="row">
    <button class="primary" onclick={save}>Save</button>
    {#if saved}<span class="muted">{saved}</span>{/if}
  </div>

  <h2>My achievements</h2>
  <button onclick={() => (location.hash = '/achievement')}>+ Add achievement</button>
  {#each achievements as a (a.id)}
    <div class="card">
      🏆 <strong>{a.name}</strong> {a.grade} · {a.style} <span class="muted">· {a.discipline} · {a.date}</span>
      {#if a.note}<div class="muted">{a.note}</div>{/if}
    </div>
  {:else}
    <p class="muted">No sends logged yet.</p>
  {/each}

  <h2>Account</h2>
  <button onclick={logout}>Log out</button>
{/if}
{#if error}<p class="error">{error}</p>{/if}
