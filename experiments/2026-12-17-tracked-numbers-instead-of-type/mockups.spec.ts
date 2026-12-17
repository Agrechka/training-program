// Pictures of the proposal in the real app's style: changes the page in the browser only, with made-up data.
// Copy into e2e/ to run (local stack needed). Saves into this experiment's mockups/.
import { test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { signUp, sql } from './helpers.ts';
const OUT = 'experiments/2026-12-17-tracked-numbers-instead-of-type/mockups';
const HANGS = [[10, 5, 10], [7, 10, 20], [7, 12, 20], [5, 15, 20], [10, -5, 8]];
const tools = () => {
  const w = window as unknown as Record<string, unknown>;
  const small = (t: string) => `<span class="muted" style="text-align:center">${t}</span>`;
  const box = (v: string | number) => `<input value="${v}" style="text-align:center;padding:8px 4px;min-height:40px;width:100%">`;
  w.kg = (v: number) => (v < 0 ? `−${-v}` : `+${v}`);
  w.table = (rows: number[][]) => `<div style="display:grid;grid-template-columns:20px 1fr 1fr 1fr;gap:6px;align-items:center;margin-top:12px"><span></span>${['sec', 'kg', 'mm'].map(small).join('')}${rows.map((r, i) => `<span class="muted">${i + 1}</span>${box(r[0])}${box((w.kg as (v: number) => string)(r[1]))}${box(r[2])}`).join('')}</div>`;
  w.boxes = (v: (string | number)[]) => `<div class="muted" style="margin-top:12px">reps</div><div style="display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-top:4px">${v.map(box).join('')}</div>`;
  w.count = (t: string) => `<div style="display:flex;align-items:center;gap:12px;margin-top:12px"><button class="icon" style="background:var(--field)">−</button><span>${t}</span><button class="icon" style="background:var(--field)">+</button></div>`;
  w.pair = (a: string, b: string, on: 0 | 1) => `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px">${[a, b].map((t, i) => `<button style="border-radius:22px;font-weight:400;font-size:14px;${i === on ? 'background:var(--text);color:#fff' : ''}">${t}</button>`).join('')}</div>`;
};
const open = async (page: Page, name: string, root: string) => {
  // Bars fixed to the bottom would cover the card in the picture.
  await page.evaluate(() => document.querySelectorAll<HTMLElement>('body *').forEach((e) => { if (['fixed', 'sticky'].includes(getComputedStyle(e).position)) e.style.display = 'none'; }));
  const c = page.locator(root, { hasText: name }); await c.locator('button.body').click(); return c; };

test('mockups', async ({ page }) => {
  const email = `mock+${Date.now()}@example.com`;
  await signUp(page, email);
  const ex = [{ name: 'Max hangs', movement_key: 'my-max-hangs', type: 'HANG', grip: 'half_crimp', target: { sets: 5, seconds: 10, added_kg: 5, edge_mm: 20 } }, { name: 'Max pull-ups', movement_key: 'my-max-pull-ups', type: 'REPS', target: { sets: 5, reps: 10 } }];
  sql(`select set_config('request.jwt.claims', json_build_object('sub', id, 'role', 'authenticated')::text, false) from auth.users where email = '${email}';
    insert into public.cycles (user_id, name, goal, climbing) select id, 'Winter', 'Send my project', 'bouldering' from auth.users where email = '${email}';
    select public.create_program('${JSON.stringify({ theme: 'strength', weeks: 4, exercises: ex })}'::jsonb);
    update public.exercise_library set focus = '{pull}', icon = 'pull-up' where movement_key = 'my-max-pull-ups' and user_id = (select id from auth.users where email = '${email}')`);

  // 1. The exercise form
  await page.goto('/#/exercise/new');
  await page.getByLabel('Name', { exact: true }).fill('Max hangs');
  await page.getByRole('button', { name: 'Fingers', exact: true }).click();
  await page.evaluate(() => {
    document.getElementById('type-label')!.textContent = 'What do you track?';
    document.getElementById('body-label')!.textContent = 'What does it train?';
    const types = document.querySelector('.types')!, row = document.querySelector('[aria-labelledby="body-label"]')!, pill = row.querySelector('button')!;
    const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px';
    grid.innerHTML = [['Sets', 1], ['Reps', 0], ['Edge size', 1], ['Time', 1], ['Weight', 1], ['Distance', 0]].map(([t, on]) => `<button style="border-radius:22px;padding:8px 4px;font-weight:400;font-size:14px;${on ? 'background:var(--text);color:#fff' : ''}">${t}</button>`).join('');
    types.replaceWith(grid);
    const c = pill.cloneNode(false) as HTMLElement; c.classList.remove('on'); c.innerHTML = '<span style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;background:var(--red)"></span>Climbing'; row.prepend(c);
  });
  await page.screenshot({ path: `${OUT}/1-form.png` });

  // 2. Edit week
  await page.goto('/#/editor'); await page.evaluate(tools);
  for (const name of ['Max pull-ups', 'Max hangs']) {
    const card = await open(page, name, '[data-ex]');
    await card.evaluate((el, name) => {
      const w = window as unknown as Record<string, (...a: unknown[]) => string>;
      const max = name === 'Max pull-ups', row = [...el.querySelectorAll('.row')].find((r) => r.querySelector('input[type=number]')) as HTMLElement;
      [...el.querySelectorAll('button')].filter((b) => b.textContent!.includes('Name, type')).forEach((b) => { b.lastChild!.textContent = ' Edit exercise'; });
      el.querySelector('.text .muted')!.textContent = max ? '5×max · 1× a week · about 15 min' : '5×10s +5kg @20mm · 1× a week · about 16 min';
      const field = (l: string, v: string | number) => `<span><label>${l}</label><input value="${v}" style="width:100%"></span>`;
      const box = document.createElement('div');
      box.innerHTML = w.count('5 sets') + (max ? w.pair('Number', 'As many as I can', 1) : w.pair('Set time', 'As long as I can', 0) + `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">${field('sec', 10)}${field('kg', '+5')}${field('mm', 20)}</div>`)
        + `<div class="row" style="gap:16px;margin-top:10px">${max ? '' : '<button class="link">Different for each set</button>'}<button class="link">Rest: ${max ? 2 : 3} min</button><button class="link">1× a week</button></div>`;
      row.replaceWith(box);
    }, name);
    await card.screenshot({ path: `${OUT}/2-plan-${name === 'Max hangs' ? 'hangs' : 'pull-ups'}.png` });
  }

  // 3. The card on the home page
  for (const [file, name, version] of [['3-log-pull-ups', 'Max pull-ups', 0], ['3-log-hangs-A', 'Max hangs', 1], ['3-log-hangs-B', 'Max hangs', 2]] as const) {
    await page.goto('/#/'); await page.reload(); await page.evaluate(tools);
    const card = await open(page, name, '.card');
    await card.getByRole('button', { name: 'Numbers & note' }).click();
    await card.evaluate((el, { version, HANGS }) => {
      const w = window as unknown as Record<string, (...a: unknown[]) => string>;
      const row = [...el.querySelectorAll('.row')].find((r) => r.querySelector('input[type=number]')) as HTMLElement;
      el.querySelector('.text .muted')!.textContent = version ? '5 sets · 5–10s' : '5×max';
      const box = document.createElement('div');
      const kg = w.kg as unknown as (v: number) => string, chip = (on: boolean) => `min-height:40px;padding:0;border-radius:12px;${on ? 'background:var(--text);color:#fff' : ''}`;
      if (version === 0) box.innerHTML = w.count('5 sets') + w.boxes([12, 10, 9, '', '']);
      if (version === 1) box.innerHTML = w.count('5 sets') + w.table(HANGS);
      if (version === 2) box.innerHTML = `<div class="muted" style="margin-top:12px">Set</div><div style="display:grid;grid-template-columns:repeat(6,1fr);gap:6px;margin-top:4px">${[1, 2, 3, 4, 5].map((i) => `<button style="${chip(i === 2)}">${i}</button>`).join('')}<button style="${chip(false)}">+</button></div><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px">${[['sec', 7], ['kg', '+10'], ['mm', 20]].map(([l, v]) => `<span><label>${l}</label><input value="${v}" style="width:100%"></span>`).join('')}</div><p class="muted">${HANGS.map((r) => `${r[0]}s ${kg(r[1])}kg @${r[2]}mm`).join(' · ')}</p>`;
      row.replaceWith(box);
    }, { version, HANGS });
    await card.screenshot({ path: `${OUT}/${file}.png` });
  }

  // All of them on one page
  const img = (f: string, t: string) => `<figure><figcaption>${t}</figcaption><img src="data:image/png;base64,${readFileSync(`${OUT}/${f}.png`).toString('base64')}"></figure>`;
  await page.setViewportSize({ width: 1290, height: 900 });
  await page.setContent(`<style>body{font:16px -apple-system,sans-serif;background:#e9e9ee;margin:24px}div{display:flex;gap:24px;align-items:start;margin-bottom:32px}figure{margin:0;width:390px}img{width:100%;border-radius:16px;background:#fff}figcaption{font-weight:600;margin-bottom:8px}</style>
    <div>${img('1-form', '1. The exercise form')}${img('2-plan-hangs', '2. Edit week: max hangs')}${img('2-plan-pull-ups', '2. Edit week: max pull-ups')}</div>
    <div>${img('3-log-pull-ups', '3. Home page: max pull-ups')}${img('3-log-hangs-A', '3. Max hangs, version A: all sets')}${img('3-log-hangs-B', '3. Max hangs, version B: one set at a time')}</div>`);
  await page.screenshot({ path: `${OUT}/all.png`, fullPage: true });
});
