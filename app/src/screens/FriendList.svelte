<script lang="ts">
  import { onMount } from 'svelte';
  import { myPeople, founderRequest, type Person, type Relation } from '../lib/friends.svelte.ts';
  import Icon from './Icon.svelte';
  import { myProfile } from '../lib/social.ts';
  import FriendButtons from './FriendButtons.svelte';
  import Avatar from './Avatar.svelte';
  import { loadPictures } from '../lib/pictures.svelte.ts';

  let mine = $state<Person[] | null>(null);
  let nameless = $state(false);
  let maker = $state<Person | null>(null);
  let error = $state('');
  async function load() {
    try {
      const people = await myPeople();
      maker = people.some((p) => p.relation === 'asks_me') ? await founderRequest() : null;
      mine = people;
      void loadPictures(people.map((p) => p.id));
      error = '';
    } catch (e) {
      error = (e as Error).message;
    }
  }
  onMount(() => {
    void load();
    myProfile().then((p) => (nameless = !p.display_name?.trim()), () => {});
  });
  const changed = load;
  const of = (r: Relation) => mine?.filter((p) => p.relation === r) ?? [];
</script>

{#snippet row(p: Person)}
  <div class="card person">
    {#if p.relation === 'blocked'}<span class="who"><Avatar id={p.id} size={40} /><span>{p.name}</span></span>
    {:else}<button class="who" onclick={() => (location.hash = `/person/${p.id}`)}><Avatar id={p.id} size={40} /><span>{p.name}</span></button>{/if}
    {#if p.relation !== 'friend'}<FriendButtons person={p} onchange={changed} compact />{/if}
  </div>
{/snippet}

{#if nameless}<p class="note">Friends can’t find you yet. <button class="link" onclick={() => (location.hash = '/profile')}>Add your name in Profile</button></p>{/if}
<button class="find wide" onclick={() => (location.hash = '/friends/find')}><Icon name="search" size={20} />Find climbers</button>
{#if error}<p class="error" role="alert">{error}</p>{/if}

{#if mine}
  {#if of('asks_me').length}<h2>Friend requests</h2>{#each of('asks_me') as p (p.id)}{@render row(p)}{/each}<p class="muted">{maker ? `${maker.name} made this app. ` : ''}If you accept, you’ll see each other’s training.</p>{/if}
  <h2>My friends</h2>
  {#each of('friend') as p (p.id)}{@render row(p)}{:else}<p class="muted">No friends yet. Find climbers and ask them.</p>{/each}
  {#if of('asked').length}<h2>Requests sent</h2>{#each of('asked') as p (p.id)}{@render row(p)}{/each}{/if}
  {#if of('blocked').length}<h2>Blocked</h2>{#each of('blocked') as p (p.id)}{@render row(p)}{/each}{/if}
{:else if !error}
  <p class="muted">Loading…</p>
{/if}

<style>
  .person { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; min-height: 60px; padding: 8px 12px; }
  .who { display: flex; align-items: center; gap: 12px; flex: 1; min-width: 130px; background: none; padding: 4px 0; text-align: left; overflow-wrap: anywhere; font-weight: 500; }
  .find { display: flex; align-items: center; justify-content: center; gap: 8px; }
  .note { background: var(--field); border-radius: 14px; padding: 10px 14px; font-size: 14px; }
  .note .link { color: var(--text); text-decoration: underline; padding: 0; }
</style>
