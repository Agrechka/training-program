<script lang="ts">
  import { dayOf } from '../lib/dates.ts';
  import { addAchievement } from '../lib/social.ts';

  let date = $state(dayOf(new Date()));
  let discipline = $state<'boulder' | 'route'>('boulder');
  let name = $state('');
  let grade = $state('');
  let style = $state<'flash' | 'onsight' | 'redpoint' | 'repeat'>('redpoint');
  let note = $state('');
  let busy = $state(false);
  let error = $state('');

  async function save(e: Event) {
    e.preventDefault();
    busy = true;
    error = '';
    try {
      await addAchievement({ date, discipline, name: name.trim(), grade: grade.trim(), style, note: note.trim() || null });
      history.back();
    } catch (err) {
      error = (err as Error).message;
    }
    busy = false;
  }
</script>

<button class="link" onclick={() => history.back()}>‹ Back</button>
<h1>New achievement</h1>
<form onsubmit={save}>
  <div class="row">
    <span style="flex:1"><label for="disc">Type</label>
      <select id="disc" bind:value={discipline}><option value="boulder">Boulder</option><option value="route">Route</option></select></span>
    <span style="flex:1"><label for="style">Style</label>
      <select id="style" bind:value={style}>
        <option value="flash">Flash</option><option value="onsight">Onsight</option>
        <option value="redpoint">Redpoint</option><option value="repeat">Repeat</option>
      </select></span>
  </div>
  <label for="aname">Name</label>
  <input id="aname" bind:value={name} required placeholder="e.g. The Mandala" />
  <div class="row">
    <span style="flex:1"><label for="grade">Grade</label><input id="grade" bind:value={grade} required placeholder="7C" /></span>
    <span style="flex:1"><label for="date">Date</label><input id="date" type="date" max={dayOf(new Date())} required bind:value={date} /></span>
  </div>
  <label for="anote">Note</label>
  <textarea id="anote" rows="2" bind:value={note} placeholder="Third session, finally stuck the crux"></textarea>
  <p style="margin-top:12px"><button class="primary" disabled={busy || !name.trim() || !grade.trim()}>Save</button></p>
  {#if error}<p class="error">{error}</p>{/if}
</form>
