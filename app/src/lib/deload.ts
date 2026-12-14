import { DELOAD } from 'coach-core';
import { deletedCache, supabase } from './data.svelte.ts';
import { addFromCatalog, myExercises } from './library.ts';

/** Ends the block's training weeks and starts its deload week. */
export async function startDeload(programId: string) {
  const mine = await myExercises();
  await Promise.all(DELOAD.map((d) => addFromCatalog(d.exercise, mine))); // their icons
  const { error } = await supabase.rpc('start_deload', {
    program: programId,
    exercises: DELOAD.map(({ exercise: e, sessions_per_week, target }) =>
      ({ name: e.name, movement_key: e.movement_key, type: e.type, discipline: e.discipline, sessions_per_week, target })),
  });
  if (error) throw error;
  deletedCache();
}
