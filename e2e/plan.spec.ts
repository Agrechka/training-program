import { readFileSync } from 'node:fs';
import { strFromU8, unzipSync } from 'fflate';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { signUpWithBlock, sql } from './helpers.ts';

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

test('plan the week on My week, by dragging or tapping; export it to Excel', async ({ page }) => {
  const email = `plan+${Date.now()}@example.com`;
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await signUpWithBlock(page, email, 'Goal');
  const day = (name: string) => page.getByRole('group', { name, exact: true });
  await expect(page.getByText('Weekly completion: 0:00 / 2:30 · 11 / 11 exercises left')).toBeVisible(); // time and count, done of the week
  await page.screenshot({ path: 'test-results/t-home.png' });
  // Climbing, then what the block is for, then mobility and cardio.
  const order = await page.locator('.card strong').allInnerTexts();
  expect([...new Set(order)]).toEqual(['Bouldering', 'Rope climbing', 'Max hangs', 'Weighted pull-ups', 'Stretching', 'Running']);
  await page.getByRole('button', { name: 'Plan your week' }).click();
  const tray = day('Not planned');
  await expect(tray.locator('.item')).toHaveCount(11);
  // 2 max hangs of 5×(10 s + 3 min), pull-ups, 2×30 min running, 3×15 min stretching, and 2 climbing exercises we can't estimate.
  await expect(page.getByText('Total: 11 exercises · about 2 h 30')).toBeVisible();
  await expect(page.getByText('2 exercises without a known time count as 1 min.')).toBeVisible();
  await page.screenshot({ path: 'test-results/plan-start.png' });

  // A finger on the icon drags to the bar; a finger on the name scrolls the page.
  const hang = tray.getByRole('button', { name: 'Max hangs 1/2' });
  await hang.evaluate((e) => e.scrollIntoView({ block: 'center' }));
  await swipe(page, hang.locator('.grab').first(), page.getByRole('button', { name: 'Move to Monday' }));
  await expect(day('Monday').getByRole('button', { name: 'Max hangs 1/2' })).toBeVisible();
  await expect(tray.locator('.item')).toHaveCount(10);
  const before = await page.evaluate(() => scrollY);
  await swipe(page, tray.getByRole('button', { name: 'Rope climbing' }).locator('.text'), page.getByRole('button', { name: 'Done', exact: true }));
  await expect(tray.locator('.item')).toHaveCount(10);
  expect(await page.evaluate(() => scrollY)).not.toBe(before);

  // Mouse into the list, then tap + tap.
  await day('Monday').scrollIntoViewIfNeeded();
  const last = tray.getByRole('button', { name: 'Stretching 3/3' });
  // The page still glides from the swipe above: wait until it stands still.
  await page.evaluate(async () => { for (let y = NaN, same = 0; same < 10;) { await new Promise(requestAnimationFrame); same = scrollY === y ? same + 1 : 0; y = scrollY; } });
  await last.evaluate((e) => { e.scrollIntoView({ block: 'start' }); scrollBy(0, -90); });
  const a = await center(last), b = await center(day('Monday'));
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 8 });
  await page.mouse.up();
  await expect(day('Monday').locator('.item')).toHaveCount(2);
  // It was made as the third, but Monday's is the first of the week now, and the others follow.
  await expect(day('Monday').getByRole('button', { name: 'Stretching 1/3' })).toBeVisible();
  await expect(tray.getByRole('button', { name: /^Stretching/ })).toHaveCount(2);
  for (const n of ['2/3', '3/3']) await expect(tray.getByRole('button', { name: `Stretching ${n}` })).toBeVisible();
  await page.screenshot({ path: 'test-results/plan-number.png' });
  await tray.getByRole('button', { name: 'Weighted pull-ups' }).click();
  await page.getByRole('button', { name: 'Move to Thursday' }).click();
  await expect(day('Thursday').locator('.item')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Move to Monday' })).toHaveText(/2\s*30m/); // hangs 16 + stretching 15
  // And back off the plan.
  await day('Monday').getByRole('button', { name: 'Stretching 1/3' }).click();
  await page.getByRole('button', { name: 'Remove from the plan' }).click();
  await expect(day('Monday').locator('.item')).toHaveCount(1);
  await page.screenshot({ path: 'test-results/plan.png' });

  await expect.poll(() => sql(`select string_agg(e.name || ' ' || w.day, ', ' order by w.day) from public.week_items w join public.exercises e on e.id = w.exercise_id
    join public.programs p on p.id = w.program_id join auth.users u on u.id = p.user_id where u.email = '${email}' and w.day is not null`)).toBe('Max hangs 1, Weighted pull-ups 4');
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  // The second max hangs moved before the first: My week numbers them by day too.
  await page.getByRole('button', { name: 'Change the plan' }).click();
  await tray.getByRole('button', { name: 'Max hangs 2/2' }).click();
  await page.getByRole('button', { name: 'Move to Thursday' }).click();
  await day('Monday').getByRole('button', { name: 'Max hangs 1/2' }).click();
  await page.getByRole('button', { name: 'Move to Saturday' }).click();
  await expect(day('Thursday').getByRole('button', { name: 'Max hangs 1/2' })).toBeVisible();
  await expect(day('Saturday').getByRole('button', { name: 'Max hangs 2/2' })).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(day('Thursday').locator('.card', { hasText: 'Max hangs' })).toContainText('1/2');
  await expect(day('Saturday').locator('.card', { hasText: 'Max hangs' })).toContainText('2/2');
  await page.screenshot({ path: 'test-results/plan-renumbered.png', fullPage: true });
  await page.getByRole('button', { name: 'Change the plan' }).click();
  await day('Thursday').getByRole('button', { name: 'Max hangs 1/2' }).click();
  await page.getByRole('button', { name: 'Remove from the plan' }).click();
  await day('Saturday').getByRole('button', { name: 'Max hangs 1/2' }).click();
  await page.getByRole('button', { name: 'Move to Monday' }).click();
  await expect(day('Monday').getByRole('button', { name: 'Max hangs 1/2' })).toBeVisible();
  await page.getByRole('button', { name: 'Done', exact: true }).click();

  // The exercises to check off are now arranged by day, the rest last.
  const groups = () => page.locator('main [role=group] > h2').allInnerTexts().then((t) => t.map((x) => x.split('\n')[0]));
  await page.reload();
  await expect.poll(groups).toEqual(['Monday', 'Thursday', 'Any day']);
  await expect(day('Thursday').locator('.card')).toHaveCount(1);
  await expect(day('Any day').locator('.card')).toHaveCount(9);
  await expect(day('Monday').getByRole('heading')).toContainText('15 min');
  await expect(day('Thursday').getByRole('heading')).toContainText('10 min');
  await expect(page.getByText('Weekly completion: 0:00 / 2:30 · 11 / 11 exercises left')).toBeVisible(); // still there once planned
  await day('Monday').locator('.card button.body').click();
  await page.getByRole('button', { name: 'RPE 7', exact: true }).click();
  await expect(day('Monday').getByText('RPE 7')).toBeVisible();
  await page.screenshot({ path: 'test-results/week-days.png', fullPage: true });

  // What the block is for.
  await page.getByRole('button', { name: 'About the strength block' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Plan your week' })).toBeVisible();
  await page.screenshot({ path: 'test-results/guide.png' });
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);

  // Next week starts from the same plan.
  await page.getByRole('button', { name: 'Finish week' }).click();
  await page.getByRole('button', { name: 'Start week 2' }).click();
  await expect(page.getByText('Week 2 of')).toBeVisible();
  await expect.poll(groups).toEqual(['Monday', 'Thursday', 'Any day']);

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
  for (const t of ['Max hangs', 'Monday', 'Thursday', 'Weight (kg)', 'Yes', 'Not started', 'Strength block, deload week. Not started.', 'No pressure climbing']) expect(text).toContain(t);
  expect(text).not.toContain('RPE 7<'); // no results
  expect(errors).toEqual([]);
});
