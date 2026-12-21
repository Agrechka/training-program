import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { befriend, signUp, signUpWithBlock, sql, weekPassed, finishWeek } from './helpers.ts';

const center = async (l: Locator) => { const b = (await l.boundingBox())!; return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };

/** A real finger: touch events through the browser, so touch-action and scrolling apply. */
async function swipe(page: Page, from: Locator, to: Locator) {
  const cdp = await page.context().newCDPSession(page);
  const a = await center(from), b = await center(to);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [a] });
  for (let i = 1; i <= 10; i++)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: a.x + (b.x - a.x) * i / 10, y: a.y + (b.y - a.y) * i / 10 }] });
  await page.screenshot({ path: 'test-results/plan-drag.png' });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('auto-plan the week from the block\'s tips, drag to change it; export it to Excel', async ({ page }) => {
  const email = `plan+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date('2026-12-14T10:00')); // a Monday
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  sql(`update public.programs set start_date = '2026-12-14' where id = ${P}`);
  await page.reload();
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  const plan = () => sql(`select string_agg(e.name || ' ' || w.day || '.' || w.day_order, ', ' order by w.day, w.day_order) from public.week_items w
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and w.week_no = (select max(week_no) from public.week_items where program_id = ${P})`);
  const rows = () => sql(`select e.name || '|' || coalesce(w.day::text, '') || '|' || coalesce(w.day_order::text, '') from public.week_items w
    join public.exercises e on e.id = w.exercise_id where w.program_id = ${P} and w.week_no = 1`).split('\n').map((r) => r.split('|'));
  await expect(page.locator('section').first().getByText('of 2 h 30')).toBeVisible();
  await page.screenshot({ path: 'test-results/t-home.png' });
  // Not planned yet: one list, climbing first, then what the block is for, then mobility and cardio.
  const order = await page.locator('.card strong').allInnerTexts();
  expect([...new Set(order)]).toEqual(['Bouldering', 'Rope climbing', 'Max hangs', 'Weighted pull-ups', 'Stretching', 'Running']);
  await expect(page.getByRole('button', { name: 'Plan your week' })).toHaveCount(0); // no separate screen
  // From the start: what's not planned on top, then the 7 empty days, from the week's day 1, to drop into.
  const groups = () => page.locator('main [role=group] > h2').allInnerTexts().then((t) => t.map((x) => x.split('\n')[0]));
  await expect.poll(groups).toEqual(['Not planned', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  await expect(page.getByText('Rest', { exact: true })).toHaveCount(7); // a day with nothing is a rest day, until something is dropped in
  await page.screenshot({ path: 'test-results/plan-start.png', fullPage: true });

  // One tap plans every day, Monday to Sunday, following the strength block's tips.
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect.poll(() => rows().every(([, d, o]) => d && o)).toBe(true);
  await expect.poll(groups).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']);
  const check = () => {
    const r = rows();
    const climbing = r.filter(([n]) => n === 'Bouldering' || n === 'Rope climbing').map(([, d]) => Number(d)).sort();
    for (let k = 1; k < climbing.length; k++) expect(climbing[k] - climbing[k - 1]).toBeGreaterThanOrEqual(2); // a day between hard days
    const hangs = r.filter(([n]) => n === 'Max hangs');
    expect(Math.abs(Number(hangs[0][1]) - Number(hangs[1][1]))).toBeGreaterThanOrEqual(3); // two days between hang sessions
    for (const [, d, o] of hangs) { // right before climbing, the same day
      const climb = r.find(([n, dd]) => (n === 'Bouldering' || n === 'Rope climbing') && dd === d);
      expect(climb).toBeTruthy();
      expect(Number(o)).toBeLessThan(Number(climb![2]));
    }
  };
  check();
  await expect(page.getByText('Rest', { exact: true }).first()).toBeVisible(); // at least one rest day
  await page.screenshot({ path: 'test-results/plan-auto.png', fullPage: true });

  // Each tap, another week.
  const first = plan();
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect.poll(() => sql(`select count(*) from public.taps t join auth.users u on u.id = t.user_id where u.email = '${email}' and t.name = 'auto_plan'`)).toBe('2'); // counted (decision 2026-12-18-count-taps)
  await expect.poll(plan).not.toBe(first);
  check();

  // Drag by the grip: Running to another day, at its end.
  const running = page.locator('[data-item]', { hasText: 'Running' }).first();
  const id = (await running.getAttribute('data-item'))!;
  const from = await running.evaluate((e) => e.closest<HTMLElement>('[data-day]')!.getAttribute('aria-label'));
  // To another day that already has something, so the order in it can be tested below.
  const to = (await page.locator('[data-day]').evaluateAll((els, f) => els.filter((e) => e.getAttribute('aria-label') !== f && e.querySelector('[data-item]'))
    .map((e) => e.getAttribute('aria-label')!), from)).filter((d) => d !== 'Not planned')[0];
  await running.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const grip = running.locator('.grip');
  const a = await center(grip);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x, a.y - 10, { steps: 3 }); // lifted: the squares come up, "Not planned" opens
  await page.getByRole('group', { name: /^Move .* to$/ }).evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  const target = day(to).locator('h2');
  await target.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const b = await center(target);
  await page.mouse.move(b.x, b.y + 4, { steps: 10 });
  await page.screenshot({ path: 'test-results/plan-drag.png' });
  await page.mouse.up();
  await expect(day(to).locator('[data-item]').last()).toHaveAttribute('data-item', id);

  // And within a day: the last card of a day to the top of it.
  const busy = day(to);
  const cards = busy.locator('[data-item]');
  const names = async () => (await cards.locator('strong').allInnerTexts());
  const before = await names();
  expect(before.length).toBeGreaterThan(1);
  await busy.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const g = await center(cards.last().locator('.grip'));
  await page.mouse.move(g.x, g.y);
  await page.mouse.down();
  await page.mouse.move(g.x, g.y - 10, { steps: 3 }); // lifted: the list opens up, then measure
  await page.getByRole('group', { name: /^Move .* to$/ }).evaluate((e) => Promise.all(e.getAnimations().map((x) => x.finished)));
  await busy.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const top = (await cards.first().boundingBox())!;
  await page.mouse.move(g.x, top.y + 6, { steps: 10 });
  await page.mouse.up();
  await expect.poll(names).toEqual([before.at(-1), ...before.slice(0, -1)]);
  await page.reload();
  await expect.poll(names).toEqual([before.at(-1), ...before.slice(0, -1)]); // saved

  // A finger on the grip drags; on the card, it scrolls the page.
  const scroll = await page.evaluate(() => scrollY);
  await swipe(page, cards.first().locator('strong'), page.locator('section').first());
  expect(await page.evaluate(() => scrollY)).not.toBe(scroll);
  await expect.poll(names).toEqual([before.at(-1), ...before.slice(0, -1)]);

  // Done on Monday; on Wednesday, auto-plan leaves it there and fills only the days left.
  sql(`update public.week_items set day = 1, day_order = 0 where id = (select w.id from public.week_items w join public.exercises e on e.id = w.exercise_id
    where w.program_id = ${P} and e.name = 'Weighted pull-ups')`);
  await page.reload();
  const monday = day('Monday').locator('[data-item]', { hasText: 'Weighted pull-ups' });
  const done = 'Weighted pull-ups';
  await monday.locator('button.body').click();
  await monday.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(monday.locator('.rpe')).toHaveText('RPE 7');
  await expect.poll(() => sql(`select count(*) from public.logs l join public.week_items w on w.id = l.week_item_id where w.program_id = ${P}`), { timeout: 10000 }).toBe('1');
  await page.clock.setFixedTime(new Date('2026-12-16T10:00'));
  await page.reload();
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect.poll(() => rows().filter(([, d]) => d === '1' || d === '2').map(([n]) => n)).toEqual([done]);
  await expect(day('Wednesday').getByText('Today')).toBeVisible();
  await page.screenshot({ path: 'test-results/week-days.png', fullPage: true });

  // What the block is for.
  await page.getByRole('button', { name: 'About the strength block' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Plan your week' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Next week starts from the same plan, days and places.
  const last = plan();
  await weekPassed(page, 7);
  await finishWeek(page);
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await weekPassed(page);
  await expect(page.getByText('Week 2 of')).toBeVisible();
  expect(plan()).toBe(last);
  expect(errors).toEqual([]);
});

test('export the block to Excel, with its plan', async ({ page }) => {
  const email = `excel+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Goal');
  // Logged before Auto-plan: its shuffle can put the first card on a later day, which can't be done yet.
  await page.locator('.card button.body').first().click();
  await page.getByRole('button', { name: 'RPE 7', exact: true }).first().click();
  // Saved before exporting: on a slow computer (GitHub's) the export came before the log, without its "Yes".
  await expect.poll(() => sql(`select count(*) from public.logs l join auth.users u on u.id = l.user_id where u.email = '${email}' and l.done`)).toBe('1');
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect(page.getByRole('group', { name: 'Monday', exact: true })).toBeVisible();
  // Excel: a sheet per week of the block, even those to come, and the exercises.
  await page.goto('/#/logbook/programs');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export to Excel' }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/^Winter \d{4}-\d\d-\d\d\.xlsx$/);
  await file.saveAs('test-results/program.xlsx');
  const zip = unzipSync(readFileSync('test-results/program.xlsx'));
  const part = (name: string) => strFromU8(zip[name]);
  const names = [...part('xl/workbook.xml').matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => m[1]);
  expect(names).toHaveLength(7);
  expect(names[0]).toMatch(/^Week 1 - \d+ \w+ \d{4}$/);
  expect(names[4]).toMatch(/^Week 5 - /);
  expect(names[5]).toMatch(/^Week 6 - /);
  expect(names[6]).toBe('Exercises');
  const text = part('xl/sharedStrings.xml');
  expect(text).toMatch(/<t>(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day<\/t>/); // the plan's days
  for (const t of ['Max hangs', 'Weight (kg)', 'Yes', 'Not started', 'Strength block, deload week. Not started.', 'No pressure climbing']) expect(text).toContain(t);
  expect(text).not.toContain('RPE 7<'); // no results
  expect(errors).toEqual([]);
});

test('by hand: the day squares come up while moving a card; drop on one, or tap the grip then a day', async ({ page }) => {
  const email = `squares+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Goal');
  const P = `(select p.id from public.programs p join auth.users u on u.id = p.user_id where u.email = '${email}')`;
  const dayOf = (name: string) => sql(`select string_agg(coalesce(w.day::text, '-'), ',' order by w.session_no) from public.week_items w join public.exercises e on e.id = w.exercise_id
    where w.program_id = ${P} and e.name = '${name}'`);
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  const squares = page.getByRole('group', { name: /^Move .* to$/ });
  await expect(squares).toHaveCount(0); // not there until a card moves

  // Tap the grip, then a day.
  await page.getByRole('button', { name: 'Move Weighted pull-ups' }).click();
  await expect(squares).toBeVisible();
  await expect(squares).toContainText('Move Weighted pull-ups to');
  await expect.poll(() => squares.evaluate((e) => getComputedStyle(e).opacity)).toBe('1'); // slid up
  await page.screenshot({ path: 'test-results/squares-tap.png' });
  await squares.getByRole('button', { name: 'Wednesday' }).click();
  await expect(squares).toHaveCount(0);
  await expect(day('Wednesday').getByText('Weighted pull-ups')).toBeVisible();
  await expect.poll(() => dayOf('Weighted pull-ups')).toBe('3');

  // Drag a card far down the list onto a square.
  const run = day('Not planned').locator('[data-item]', { hasText: 'Running' }).first();
  await run.scrollIntoViewIfNeeded();
  const g = (await run.locator('.grip').boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height / 2);
  await page.mouse.down();
  await page.mouse.move(g.x, g.y - 20, { steps: 4 });
  await expect(squares).toBeVisible();
  await squares.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished))); // slid up
  const sat = (await squares.getByRole('button', { name: 'Saturday' }).boundingBox())!;
  const y0 = await page.evaluate(() => scrollY);
  await page.mouse.move(sat.x + sat.width / 2, sat.y - 30, { steps: 4 }); // just above the squares: the page stays still
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => scrollY)).toBe(y0);
  await page.mouse.move(sat.x + sat.width / 2, sat.y + sat.height / 2, { steps: 4 });
  await expect(squares.getByRole('button', { name: 'Saturday' })).toHaveClass(/over/);
  await page.screenshot({ path: 'test-results/squares-drag.png' });
  await page.mouse.up();
  await expect(squares).toHaveCount(0);
  await expect.poll(() => dayOf('Running')).toMatch(/^(6,-|-,6)$/);
  // Then the page shows it on its day, with a small Undo.
  await expect(day('Saturday').getByText('Running')).toBeInViewport();
  const undo = page.getByRole('status').filter({ hasText: 'Moved to Saturday' });
  await expect(undo).toBeVisible();
  await page.screenshot({ path: 'test-results/squares-undo.png' });
  await undo.getByRole('button', { name: 'Undo' }).click();
  await expect.poll(() => dayOf('Running')).toBe('-,-');
  await expect(undo).toHaveCount(0);
  await expect(day('Not planned').getByText('Running').first()).toBeInViewport();
  await page.getByRole('button', { name: 'Move Running' }).first().click();
  await squares.getByRole('button', { name: 'Saturday' }).click();
  await expect.poll(() => dayOf('Running')).toMatch(/^(6,-|-,6)$/);

  // Squares show each day's time; with the keyboard, the grip then a day; back to not planned; Escape cancels.
  await page.getByRole('button', { name: 'Move Weighted pull-ups' }).focus();
  await page.keyboard.press('Enter');
  await expect(squares.getByRole('button', { name: 'Saturday' })).toContainText('30 min');
  await expect(squares.getByRole('button', { name: 'Monday' })).toContainText('Rest');
  await squares.getByRole('button', { name: 'Not planned' }).click();
  await expect.poll(() => dayOf('Weighted pull-ups')).toBe('-');
  await page.getByRole('button', { name: 'Move Weighted pull-ups' }).focus();
  await page.keyboard.press('Enter');
  await expect(squares).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(squares).toHaveCount(0);
  // Moves and Undo are counted (decision 2026-12-18-count-taps): Wednesday, Saturday, Not planned; one Undo.
  const taps = (name: string) => sql(`select count(*) from public.taps t join auth.users u on u.id = t.user_id where u.email = '${email}' and t.name = '${name}'`);
  await expect.poll(() => taps('undo')).toBe('1');
  expect(Number(taps('move_card'))).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('a friend sees my week as I do: not planned, then the days, in my order', async ({ page, browser }) => {
  const a = `planned+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  const b = `friend+${Date.now()}${Math.random().toString(36).slice(2, 6)}@example.com`;
  await signUpWithBlock(page, a, 'Goal');
  const groupsOf = (p: Page, sel: string) => p.locator(sel).evaluateAll((gs) => gs.map((g) =>
    `${g.getAttribute('aria-label')}: ${[...g.querySelectorAll('.card')].map((c) => c.querySelector('strong')!.textContent).join(', ')}`));
  await page.getByRole('button', { name: 'Auto-plan week' }).click();
  await expect(page.getByRole('group', { name: 'Monday', exact: true })).toBeVisible();
  // One left unplanned, and one moved to the top of its day.
  const run = page.locator('[data-item]', { hasText: 'Running' }).first();
  await run.getByRole('button', { name: 'Move Running' }).click();
  await page.getByRole('group', { name: /^Move .* to$/ }).getByRole('button', { name: 'Not planned' }).click();
  await expect(page.getByRole('group', { name: 'Not planned', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('group', { name: 'Not planned', exact: true }).locator('.card')).toHaveCount(1);
  const mine = (await groupsOf(page, 'main [data-day]')).filter((g) => !g.endsWith(': '));

  const other = await browser.newContext();
  const friend = await other.newPage();
  await signUp(friend, b);
  befriend(a, b);
  const id = sql(`select id from auth.users where email = '${a}'`);
  await friend.goto(`/#/person/${id}`);
  await expect(friend.getByRole('group', { name: 'Not planned', exact: true })).toBeVisible();
  const theirs = (await groupsOf(friend, 'main .day')).filter((g) => !g.endsWith(': '));
  expect(theirs).toEqual(mine);
  await expect(friend.getByText('Rest', { exact: true }).first()).toBeVisible();
  await expect(friend.locator('.card', { hasText: 'Max hangs' }).first()).toContainText(/1\/2/);
  await friend.screenshot({ path: 'test-results/friend-week.png', fullPage: true });
  // "Friend" sits under the name; the mantra has the whole width beside the picture.
  const tag = friend.locator('.who .tag');
  await expect(tag).toHaveText('Friend');
  const name = (await friend.locator('.who h1').boundingBox())!, t = (await tag.boundingBox())!, mantra = (await friend.locator('.who .line').boundingBox())!;
  expect(t.y).toBeGreaterThanOrEqual(name.y + name.height - 1);
  expect(mantra.y).toBeGreaterThanOrEqual(t.y + t.height - 1);
  await friend.locator('.head').screenshot({ path: 'test-results/friend-head.png' });
  await other.close();
});
