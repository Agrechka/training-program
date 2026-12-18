<script lang="ts">
  // The numbers of an exercise: one line for every set, or a line per set. The same for a plan and a log.
  import { MAX_SETS, maxOf, SET_FIELDS, setFields, setsOf, SIDES, type Side, type SetField, type SetValues, type Track, type Values } from 'coach-core';
  import { untrack, type Snippet } from 'svelte';
  import { LABEL, restText } from '../lib/values.ts';
  import NumberField from './NumberField.svelte';

  let { id, value = $bindable(), tracks, log = false, own = false, onedit, children }: {
    id: string; value: Values; tracks: readonly Track[];
    /** Logging: rest and "max set" are only planned. */
    log?: boolean;
    /** Made by someone: recommended exercises keep the rest and the effort of their description. */
    own?: boolean;
    onedit?: () => void;
    /** More links, next to "Different for each set". */
    children?: Snippet;
  } = $props();

  const sets = $derived(tracks.includes('sets'));
  const limit = $derived(maxOf(tracks));
  const open = $derived<SetField[]>(limit === 'reps' ? ['reps', 'reps_per_set'] : ['seconds', 'minutes']);
  const all = $derived(setFields(tracks, value));
  /** A planned max set has no number yet. */
  const fields = $derived(value.max && !log ? all.filter((f) => !open.includes(f)) : all);
  /** Left and right apart: every set says its side. */
  const sided = $derived(!!value.by_set?.some((s) => s.side));
  const apart = $derived(sided ? SIDES.map((side) => ({ side, name: side === 'left' ? 'Left' : 'Right', rows: setsOf(value, side)! })).filter((s) => s.rows.length) : []);
  const count = $derived(sided ? Math.max(...apart.map((s) => s.rows.length)) : value.by_set?.length ?? value.sets ?? null);
  /** With sides apart, whether a side's sets also differ. Otherwise by_set says it. */
  let perSet = $state(untrack(() => sided && ((log && !!value.max) || apart.some(({ rows }) => rows.length < count! || rows.some((s) => SET_FIELDS.some((f) => (s[f] ?? null) !== (rows[0][f] ?? null)))))));
  // One side did fewer sets: its missing ones are empty boxes.
  untrack(() => {
    if (sided) value.by_set = apart.flatMap(({ side, rows }) => [...rows, ...Array.from({ length: count! - rows.length }, () => ({ side }))]);
  });
  /** One number per set: small boxes side by side instead of lines. */
  const strip = $derived(fields.length === 1 && fields[0] !== 'added_kg');
  let resting = $state(false);
  let unit = $state<'km' | 'm' | null>(null);
  const km = $derived((unit ?? ((value.distance_m ?? (sets ? 0 : 1000)) >= 1000 ? 'km' : 'm')) === 'km');

  const line = (): SetValues => Object.fromEntries(all.map((f) => [f, value[f] ?? null]));
  const changed = () => onedit?.();
  function put(f: SetField, v: number | null, i?: number) {
    if (i == null) value[f] = v;
    else value.by_set![i][f] = v;
    changed();
  }
  /** Sets that are the same on a side change together. */
  function putSide(f: SetField, v: number | null, side: Side, i?: number) {
    setsOf(value, side)!.forEach((s, at) => { if (i == null || at === i) s[f] = v; });
    changed();
  }
  const bare = (s: SetValues): SetValues => ({ ...s, side: undefined });
  function split() {
    perSet = !!value.by_set;
    const rows = value.by_set ?? Array.from({ length: value.sets ?? 1 }, line);
    value.by_set = SIDES.flatMap((side) => rows.map((s) => ({ ...s, side })));
    changed();
  }
  function join() {
    const rows = apart[0].rows.map(bare);
    if (perSet) value.by_set = rows;
    else Object.assign(value, rows[0], { side: undefined, by_set: null });
    value.sets = rows.length;
    changed();
  }
  function only(side: Side) {
    value.by_set = setsOf(value, side)!;
    changed();
  }
  /** The other side again, starting as this one. */
  function addOther() {
    const { side, rows } = apart[0], copy = rows.map((s) => ({ ...s, side: side === 'left' ? 'right' as const : 'left' as const }));
    value.by_set = side === 'left' ? [...rows, ...copy] : [...copy, ...rows];
    changed();
  }
  function resize(n: number) {
    if (!(n >= 1)) return;
    n = Math.min(MAX_SETS, Math.round(n));
    if (sided) value.by_set = apart.flatMap(({ rows }) => grow([...rows], n));
    else if (value.by_set) grow(value.by_set, n);
    value.sets = n;
    changed();
  }
  function grow(rows: SetValues[], n: number) {
      // In a log of max sets, another set starts empty.
      while (rows.length < n) rows.push({ ...rows.at(-1), ...(value.max && log ? Object.fromEntries(open.filter((f) => all.includes(f)).map((f) => [f, null])) : {}) });
      rows.length = n;
      return rows;
  }
  function vary() {
    if (sided) {
      perSet = !perSet;
      if (!perSet) value.by_set = apart.flatMap(({ rows }) => rows.map(() => ({ ...rows[0] })));
    } else if (value.by_set) Object.assign(value, value.by_set[0], { by_set: null });
    else value.by_set = Array.from({ length: value.sets ?? 1 }, line);
    changed();
  }
  function setMax(on: boolean) {
    if (!!value.max === on) return;
    value.max = on;
    if (on && !sided && all.every((f) => open.includes(f))) value.by_set = null; // nothing left that could differ
    for (const s of [value, ...(value.by_set ?? [])]) for (const f of open) if (all.includes(f)) s[f] = on ? null : f === 'reps' || f === 'reps_per_set' ? 5 : f === 'minutes' ? 1 : 30;
    changed();
  }
  /** Seconds or minutes, metres or kilometres. */
  function switchUnit(f: SetField) {
    if (f === 'distance_m') return void (unit = km ? 'm' : 'km');
    const to = f === 'seconds' ? 'minutes' : 'seconds';
    for (const s of [value, ...(value.by_set ?? [])]) {
      const v = s[f];
      s[to] = v == null ? null : to === 'minutes' ? Math.max(1, Math.round(v / 60)) : v * 60;
      s[f] = null;
    }
    // Empty numbers don't say which unit they are in.
    if (value[to] == null && !value.by_set) value[to] = to === 'minutes' ? 1 : 30;
    changed();
  }
  const label = (f: SetField) => (f === 'distance_m' && km ? 'km' : LABEL[f]);
  const switchable = (f: SetField) => f === 'distance_m' || ((f === 'seconds' || f === 'minutes') && !(value[f] == null && !value.by_set?.some((s) => s[f] != null)));
  const num = (v: string) => (v === '' ? null : Number(v));
</script>

{#snippet head(f: SetField)}
  {#if switchable(f)}<button type="button" class="unit" aria-label={`Switch to ${f === 'distance_m' ? (km ? 'metres' : 'kilometres') : f === 'seconds' ? 'minutes' : 'seconds'}`} onclick={() => switchUnit(f)}>{label(f)}</button>{:else}<span class="unit">{label(f)}</span>{/if}
{/snippet}

{#if sets}
  <div class="sets">
    <button type="button" aria-label="One set less" disabled={count == null || count <= 1} onclick={() => resize((count ?? 1) - 1)}>−</button>
    <input id={`${id}-sets`} aria-label="sets" type="number" inputmode="numeric" min="1" max={MAX_SETS} value={count ?? ''} onchange={(e) => resize(Number(e.currentTarget.value))} />
    <span>set{count === 1 ? '' : 's'}</span>
    <button type="button" aria-label="One set more" disabled={(count ?? 0) >= MAX_SETS} onclick={() => resize((count ?? 0) + 1)}>+</button>
  </div>
{/if}
{#if limit && !log && own && (sets || limit === 'reps')}
  <div class="pair" role="group" aria-label={limit === 'reps' ? 'How many reps' : 'How long'}>
    <button type="button" class:on={!value.max} aria-pressed={!value.max} onclick={() => setMax(false)}>{limit === 'reps' ? 'Number' : 'Set time'}</button>
    <button type="button" class:on={value.max} aria-pressed={!!value.max} onclick={() => setMax(true)}>Max set</button>
  </div>
{/if}
{#if fields.length}
  {#if sided && perSet && strip}
    <div class="strip-head">{@render head(fields[0])}</div>
    {#each apart as { side, name, rows }}
      <div class="side"><span class="name">{name}</span><div class="strip">
        {#each rows as s, i}<NumberField id={`${id}-${side}-${i}`} label={`${name}, set ${i + 1} ${label(fields[0])}`} field={fields[0]} km={km && fields[0] === 'distance_m'} value={s[fields[0]]} set={(v) => putSide(fields[0], v, side, i)} />{/each}
      </div></div>
    {/each}
  {:else if sided && perSet}
    <div class="lines" style={`grid-template-columns:12px 38px repeat(${fields.length}, minmax(0, 1fr))`}>
      <span></span><span></span>{#each fields as f}{@render head(f)}{/each}
      {#each { length: count ?? 0 } as _, i}
        {#each apart as { side, name, rows }, at}
          <span class="no" class:next={i && !at}>{at ? '' : i + 1}</span><span class="name" class:next={i && !at}>{name}</span>
          {#each fields as f}<div class:next={i && !at}><NumberField id={`${id}-${side}-${i}-${f}`} label={`${name}, set ${i + 1} ${label(f)}`} field={f} km={km && f === 'distance_m'} value={rows[i]?.[f]} set={(v) => putSide(f, v, side, i)} /></div>{/each}
        {/each}
      {/each}
    </div>
  {:else if sided}
    <div class="lines" style={`grid-template-columns:38px repeat(${Math.max(3, fields.length)}, minmax(0, 1fr))`}>
      <span></span>{#each fields as f}{@render head(f)}{/each}
      {#each apart as { side, name, rows }}
        <span class="name first">{name}</span>
        {#each fields as f}<NumberField id={`${id}-${side}-${f}`} label={`${name} ${label(f)}`} field={f} km={km && f === 'distance_m'} value={rows[0][f]} set={(v) => putSide(f, v, side)} />{/each}
      {/each}
    </div>
  {:else if value.by_set && strip}
    <div class="strip-head">{@render head(fields[0])}</div>
    <div class="strip">
      {#each value.by_set as s, i}<NumberField id={`${id}-${i}`} label={`Set ${i + 1} ${label(fields[0])}`} field={fields[0]} km={km && fields[0] === 'distance_m'} value={s[fields[0]]} set={(v) => put(fields[0], v, i)} />{/each}
    </div>
  {:else if value.by_set}
    <div class="lines" style={`grid-template-columns:16px repeat(${fields.length}, minmax(0, 1fr))`}>
      <span></span>{#each fields as f}{@render head(f)}{/each}
      {#each value.by_set as s, i}
        <span class="no">{i + 1}</span>
        {#each fields as f}<NumberField id={`${id}-${i}-${f}`} label={`Set ${i + 1} ${label(f)}`} field={f} km={km && f === 'distance_m'} value={s[f]} set={(v) => put(f, v, i)} />{/each}
      {/each}
    </div>
  {:else}
    <div class="lines" style={`grid-template-columns:repeat(${Math.max(3, fields.length)}, minmax(0, 1fr))`}>
      {#each fields as f}<div>{@render head(f)}<NumberField id={`${id}-${f}`} label={label(f)} field={f} km={km && f === 'distance_m'} value={value[f]} set={(v) => put(f, v)} /></div>{/each}
    </div>
  {/if}
{/if}
{#if (sets && fields.length) || (own && sets && !log) || children}
  <div class="links">
    {#if sided}
      {#if apart.length > 1}
        <button type="button" class="link" onclick={join}>Same on both sides</button>
        {#each apart as { side }}<button type="button" class="link" onclick={() => only(side)}>Only {side}</button>{/each}
      {:else}<button type="button" class="link" onclick={addOther}>Add {apart[0].side === 'left' ? 'right' : 'left'}</button>{/if}
    {:else if sets && fields.length && tracks.includes('sides')}<button type="button" class="link" onclick={split}>Different for each side</button>{/if}
    {#if sets && fields.length && (sided ? perSet || count! > 1 : value.by_set || (count ?? 0) > 1)}<button type="button" class="link" onclick={vary}>{(sided ? perSet : value.by_set) ? 'Same for every set' : 'Different for each set'}</button>{/if}
    {#if !log && ((own && sets) || all.includes('on_s'))}<button type="button" class="link" aria-expanded={resting} onclick={() => (resting = !resting)}>{restText(value) ? `Rest: ${restText(value).replace(' between sets', '')}` : 'Add rest'}</button>{/if}
    {@render children?.()}
  </div>
{/if}
{#if resting && !log}
  <div class="rest">
    {#if own && sets}<div><label for={`${id}-rest`}>Rest between sets, min</label><input id={`${id}-rest`} type="number" inputmode="decimal" min="0" step="0.5" value={value.rest_s != null ? value.rest_s / 60 : ''}
      oninput={(e) => { const v = num(e.currentTarget.value); value.rest_s = v == null ? null : Math.round(v * 60); changed(); }} /></div>{/if}
    {#if all.includes('on_s')}<div><label for={`${id}-off`}>Rest between reps, sec</label><input id={`${id}-off`} type="number" inputmode="numeric" min="0" value={value.off_s ?? ''}
      oninput={(e) => { value.off_s = num(e.currentTarget.value); changed(); }} /></div>{/if}
  </div>
{/if}

<style>
  .sets { display: flex; align-items: center; gap: 10px; margin-top: 12px; }
  .sets button { width: 44px; padding: 0; }
  .sets input { width: 24px; min-width: 0; padding: 0; text-align: right; background: none; appearance: textfield; -moz-appearance: textfield; }
  .sets input::-webkit-inner-spin-button { display: none; }
  .sets span { margin-left: -4px; }
  .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 12px; }
  .pair button { border-radius: 22px; font-weight: 400; font-size: 14px; }
  .pair .on { background: var(--text); color: #fff; }
  .lines { display: grid; gap: 6px; align-items: center; margin-top: 8px; }
  .unit { display: block; width: 100%; min-height: 28px; padding: 0; background: none; font-size: 13px; font-weight: 400; line-height: 28px; text-align: center; color: var(--muted); }
  button.unit { text-decoration: underline dotted; text-underline-offset: 3px; }
  .strip-head { width: max-content; margin-top: 8px; }
  .strip { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .no { font-size: 13px; color: var(--muted); }
  .name { font-size: 13px; }
  .first { grid-column: 1; }
  .next { margin-top: 8px; }
  .side { display: grid; grid-template-columns: 38px minmax(0, 1fr); gap: 6px; align-items: center; margin-bottom: 6px; }
  .links { display: flex; flex-wrap: wrap; gap: 4px 16px; margin: 8px 0; }
  .links :global(.link) { min-height: 32px; padding-left: 0; padding-right: 0; }
  .rest { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 12px; }
  .rest input { width: 100%; }
</style>
