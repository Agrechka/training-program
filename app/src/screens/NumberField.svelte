<script lang="ts">
  // One number. Weight also gets a + / − button: the iPhone's number keyboard has no minus key.
  import type { SetField } from 'coach-core';

  let { id, label, field, km = false, value, set }: {
    id: string; label: string; field: SetField; /** Distances typed in km, kept in metres. */ km?: boolean;
    value: number | null | undefined; set: (v: number | null) => void;
  } = $props();

  const weight = $derived(field === 'added_kg');
  // Chosen before a number is typed, or on 0.
  let off = $state(false);
  $effect(() => { if (value) off = value < 0; });
  const shown = $derived(value == null ? '' : km ? value / 1000 : weight ? Math.abs(value) : value);
  const step = $derived(weight || field === 'edge_mm' ? 0.5 : km ? 0.1 : 1);

  function type(text: string) {
    if (text === '') return set(null);
    const n = Number(text);
    if (!weight) return set(km ? Math.round(n * 1000) : n);
    if (text.startsWith('-')) off = true; // typed on a computer
    set(off && n ? -Math.abs(n) : Math.abs(n));
  }
</script>

<span class="field">
  {#if weight}<button type="button" aria-label={off ? 'Taken off: switch to added' : 'Added: switch to taken off'} title={off ? 'Taken off' : 'Added'}
    onclick={() => { off = !off; if (value) set(-value); }}>{off ? '−' : '+'}</button>{/if}
  <input {id} aria-label={label} type="number" inputmode="decimal" min={weight ? undefined : 0} {step} value={shown} class:weight
    oninput={(e) => type(e.currentTarget.value)} />
</span>

<style>
  .field { display: flex; min-width: 0; background: var(--field); border-radius: 12px; }
  .field input { width: 100%; min-width: 0; padding: 10px 4px; text-align: center; background: none; appearance: textfield; -moz-appearance: textfield; }
  input::-webkit-inner-spin-button { display: none; }
  .field input.weight { padding-left: 0; text-align: left; }
  button { flex: none; width: 34px; padding: 0; background: none; font-size: 17px; color: var(--muted); }
</style>
