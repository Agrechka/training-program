import { chromium, devices } from '@playwright/test';
import { signUp, sql } from './helpers.ts';
import { buildProtocol } from '../coach-core/src/index.ts';
// Opens a phone-sized window with a made-up climber, two training programs and a few friends.
// Local test database only. Needs `npx supabase start` and the dev server; close the window to stop.

/** The story below was written for 13 December 2026: moves its dates to now, keeping the weekday. */
const weeks = Math.floor((Date.now() - Date.parse('2026-12-13T00:00')) / (7 * 86_400_000));
const at = (day: string) => new Date(Date.parse(day) + weeks * 7 * 86_400_000).toISOString().slice(0, 10);
const email = `demo+${Date.now()}@example.com`;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Names are unique, and an earlier demo may still use them. */
const named = (uid: string, name: string) => {
  let free = name;
  for (let i = 2; sql(`select 1 from public.profiles where public.name_key(display_name) = public.name_key('${free}')`); i++) free = `${name} ${i}`;
  sql(`update public.profiles set display_name = '${free}' where id = '${uid}'`);
};
const q = (s: string) => s.replaceAll("'", "''");
const b = await chromium.launch({ headless: false, args: ['--window-size=430,900'] });
const ctx = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, viewport: { width: 390, height: 760 }, baseURL: `http://127.0.0.1:${process.env.APP_PORT ?? 5173}` } as object);
const page = await ctx.newPage();
await signUp(page, email);
let uid = sql(`select id from auth.users where email = '${email}'`);
const mineId = uid;
let as = `select set_config('request.jwt.claims', json_build_object('sub', '${uid}', 'role', 'authenticated')::text, false);`;
const notes = ['Felt strong today', 'Skin was bad, stopped early', 'Last set was a fight', 'Slept badly', 'Finally stuck the crux move', 'Easy, could have added weight'];
const KG: Record<string, number> = { 'max-hang': 12, 'weighted-pullup': 18, 'arnold-press': 12 };
function block(theme: string, start: string, weeks: number, upTo: number, climbing: string, done: boolean, last = 7) {
  const ex = buildProtocol(theme as never, climbing as never, { random: rnd }).map(({ exercise: e, sessions_per_week, target }) => ({
    name: e.name, movement_key: e.movement_key, type: e.type, grip: e.grip, discipline: e.discipline, coach_enabled: e.coach, sessions_per_week,
    target: { ...target, ...(target.added_kg != null ? { added_kg: KG[e.movement_key] ?? 10 } : {}) } }));
  const pid = sql(`${as} select public.create_program('${q(JSON.stringify({ theme, weeks, start_date: start, exercises: ex }))}'::jsonb)`).split('\n').at(-1)!;
  for (let w = 1; w <= upTo; w++) {
    if (w > 1) sql(`${as} insert into public.week_reviews (program_id, week_no) values ('${pid}', ${w - 1}); select public.start_next_week((select id from public.week_reviews where program_id = '${pid}' and week_no = ${w - 1}), null);
      update public.week_items set target_added_kg = target_added_kg + 1 where program_id = '${pid}' and week_no = ${w} and target_added_kg is not null`);
    const items = sql(`select w.id || '|' || w.type || '|' || w.session_no from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = '${pid}' and w.week_no = ${w} order by e.sort_order, w.session_no`).split('\n');
    items.forEach((row, i) => {
      const [id, type, s] = row.split('|');
      const d = type === 'SESSION' ? [2, 4, 6][i % 3] : type === 'TIMED' ? Number(s) * 3 : type === 'HANG' ? (i % 2 ? 4 : 1) : [1, 4, 6][i % 3];
      if (w === upTo && d > last) return;
      const ok = rnd() > 0.07, note = rnd() > 0.7 ? `'${notes[Math.floor(rnd() * notes.length)]}'` : 'null';
      sql(`insert into public.logs (week_item_id, user_id, done, rpe, note, logged_at, actual_sets, actual_reps, actual_seconds, actual_added_kg, actual_edge_mm, actual_minutes, actual_on_s, actual_off_s, actual_reps_per_set)
        select id, '${uid}', ${ok}, ${ok ? 6 + Math.floor(rnd() * 4) : 'null'}, ${note}, '${start}'::date + ${(w - 1) * 7 + d - 1} + time '18:30' + interval '${i} minutes', target_sets, target_reps, target_seconds, target_added_kg, target_edge_mm, target_minutes, target_on_s, target_off_s, target_reps_per_set from public.week_items where id = '${id}'`);
    });
  }
  if (done) sql(`${as} select public.finish_block('${pid}')`);
  return pid;
}
const cycle = (name: string, goal: string, climbing: string, at: string) => sql(`insert into public.cycles (user_id, name, goal, climbing, created_at) values ('${uid}', '${name}', '${goal}', '${climbing}', '${at}')`);
const send = (pid: string, date: string, d: string, name: string, grade: string, style: string, note: string) =>
  sql(`insert into public.achievements (user_id, program_id, date, discipline, name, grade, style, note) values ('${uid}', '${pid}', '${date}', '${d}', '${name}', '${grade}', '${style}', '${note}')`);
cycle('Summer 2026', 'Onsight 7c', 'sport', at('2026-08-03'));
const p0 = block('performance', at('2026-08-03'), 3, 3, 'sport', true);
send(p0, at('2026-08-21'), 'route', 'Demo Route', '7c', 'onsight', 'Goal reached!');
sql(`update public.cycles set status = 'completed' where user_id = '${uid}'`);
cycle('Winter 2027', 'Send my 8A project', 'both', at('2026-10-12'));
const g = block('general', at('2026-10-12'), 4, 4, 'both', true);
const st = block('strength', at('2026-11-16'), 5, 4, 'both', false, 6);
// Made by the climber: max sets, done last week.
sql(`${as} insert into public.exercise_library (name, movement_key, type, focus, tracks) values ('Max pull-ups', 'max-pull-ups', 'REPS', '{pull}', '{sets,reps,weight}');
  insert into public.exercises (program_id, name, movement_key, type, sort_order, base_sets, base_max, base_rest_s) values ('${st}', 'Max pull-ups', 'max-pull-ups', 'REPS', 99, 5, true, 120);
  insert into public.week_items (program_id, exercise_id, week_no, session_no, type, target_sets, target_max, target_rest_s) select program_id, id, w, 1, 'REPS', 5, true, 120 from public.exercises, (values (3), (4)) v(w) where program_id = '${st}' and movement_key = 'max-pull-ups';
  insert into public.logs (week_item_id, rpe, note, logged_at, actual_sets, actual_reps, actual_by_set) select w.id, 9, 'Last set was a fight', '${at('2026-12-04')} 18:30', 5, 7, '[{"reps":12},{"reps":10},{"reps":9},{"reps":8},{"reps":7}]'
    from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = '${st}' and w.week_no = 3 and e.movement_key = 'max-pull-ups'`);
// One leg at a time: last week the right one did less.
sql(`${as} insert into public.exercise_library (name, movement_key, type, focus, tracks) values ('My split squats', 'my-split-squats', 'REPS', '{legs}', '{sets,reps,weight,sides}');
  insert into public.exercises (program_id, name, movement_key, type, sort_order, base_sets, base_reps, base_added_kg, base_rest_s, base_each_side) values ('${st}', 'My split squats', 'my-split-squats', 'REPS', 100, 3, 8, 10, 120, true);
  insert into public.week_items (program_id, exercise_id, week_no, session_no, type, target_sets, target_reps, target_added_kg, target_rest_s, target_each_side) select program_id, id, w, 1, 'REPS', 3, 8, 10, 120, true from public.exercises, (values (3), (4)) v(w) where program_id = '${st}' and movement_key = 'my-split-squats';
  insert into public.logs (week_item_id, rpe, logged_at, actual_sets, actual_reps, actual_added_kg, actual_each_side, actual_by_set) select w.id, 8, '${at('2026-12-04')} 18:40', 3, 6, 10, true,
    (select jsonb_agg(jsonb_build_object('side', x.side, 'reps', x.reps, 'added_kg', 10)) from (values ('left', 8), ('left', 8), ('left', 8), ('right', 6), ('right', 6), ('right', 6)) x(side, reps))
    from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = '${st}' and w.week_no = 3 and e.movement_key = 'my-split-squats'`);
send(g, at('2026-11-01'), 'boulder', 'Demo Traverse', '7B+', 'flash', 'Easier than it looks');
send(st, at('2026-12-12'), 'boulder', 'Demo Boulder', '7C+', 'redpoint', 'Third session, finally stuck the crux');
named(mineId, 'Demo climber');
// A friend, someone who asks, and two people to find.
uid = sql(`insert into auth.users (id, email) values (gen_random_uuid(), 'friend+${Date.now()}@example.com') returning id`);
as = `select set_config('request.jwt.claims', json_build_object('sub', '${uid}', 'role', 'authenticated')::text, false);`;
named(uid, 'Demo friend');
sql(`insert into public.friendships values ('${uid}', '${mineId}', true)`);
for (const [n, vis, asks] of [['Lena Demo', 'private', true], ['Marco Demo', 'public', false], ['Sam Demo', 'private', false]] as const) {
  const id = sql(`insert into auth.users (id, email) values (gen_random_uuid(), '${n.split(' ')[0].toLowerCase()}+${Date.now()}@example.com') returning id`);
  named(id, n);
  sql(`update public.profiles set visibility = '${vis}' where id = '${id}'`);
  if (asks) sql(`insert into public.friendships values ('${id}', '${mineId}', false)`);
}
cycle('Spring trip', 'Climb my first 8a', 'sport', at('2026-11-30'));
const fp = block('power', at('2026-11-30'), 4, 2, 'sport', false, 6);
send(fp, at('2026-12-12'), 'route', 'Friend Route', '7c+', 'redpoint', 'So happy with this one');
// Their week is planned, all but the last exercise, so their page shows the days as their home page does.
sql(`with items as (select wi.id, row_number() over (order by e.sort_order, wi.session_no) k, count(*) over () n from public.week_items wi
    join public.exercises e on e.id = wi.exercise_id where wi.program_id = '${fp}' and wi.week_no = (select max(week_no) from public.week_items where program_id = '${fp}'))
  update public.week_items wi set day = case when k < n then (array[1,1,2,4,4,6,6,7,3,5,5,7])[((k - 1) % 12) + 1] end, day_order = case when k < n then k end
    from items where wi.id = items.id`);
// New comments, for the red dot on Friends.
sql(`${as} insert into public.comments (achievement_id, body) select id, 'Congrats, you earned this one! 🔥' from public.achievements where user_id = '${mineId}' and name = 'Demo Boulder'`);
sql(`${as} insert into public.comments (week_item_id, body) select w.id, 'So strong! What edge is this?' from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = '${st}' and w.week_no = 4 and e.type = 'HANG' limit 1`);
// Fist bumps: from two people on one thing, from one on another.
for (const who of [uid, sql(`select id from public.profiles where display_name like 'Marco Demo%' order by (select created_at from auth.users u where u.id = profiles.id) desc nulls last, id limit 1`)])
  sql(`insert into public.fist_bumps (user_id, achievement_id) select '${who}', id from public.achievements where user_id = '${mineId}' and name = 'Demo Boulder'`);
sql(`insert into public.fist_bumps (user_id, week_item_id) select '${uid}', w.id from public.week_items w join public.exercises e on e.id = w.exercise_id where w.program_id = '${st}' and w.week_no = 4 and e.type = 'SESSION' limit 1`);
// And an older comment, seen long ago.
sql(`${as} with made as (insert into public.comments (achievement_id, body) select id, 'Flash?! Teach me' from public.achievements where user_id = '${mineId}' and name = 'Demo Traverse' returning 1) select count(*) from made;
  update public.comments set created_at = now() - interval '6 weeks' where body = 'Flash?! Teach me' and author_id = '${uid}'`);
sql(`insert into public.stokes_seen values ('${mineId}', now() - interval '1 week') on conflict (user_id) do update set at = excluded.at`);
uid = mineId;
await page.goto('/#/');
await page.reload();
page.on('download', (d) => void d.saveAs(`${process.env.HOME}/Downloads/${d.suggestedFilename()}`));
console.log('READY');
await new Promise((r) => b.on('disconnected', r));
