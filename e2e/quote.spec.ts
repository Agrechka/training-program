import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { signUp } from './helpers.ts';

test('the line of the day fills its lines on every screen', async ({ page }) => {
  const lines: string[] = ['quotes', 'holiday-quotes'].flatMap((f) => Object.values(JSON.parse(readFileSync(`app/src/lib/${f}.json`, 'utf8'))));
  await signUp(page, `quote+${Date.now()}@example.com`);
  const quote = page.locator('.me + .quote');
  for (const [i, width] of [320, 390, 430, 1200, 320].entries()) {
    await page.setViewportSize({ width, height: 760 });
    await expect(quote).toBeVisible();
    await page.waitForTimeout(100);
    expect(lines).toContain((await quote.textContent())?.trim());
    const m = await quote.evaluate((p) => {
      const room = p.querySelector('.room')!, l = [...p.querySelectorAll('.line')];
      const of = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
      return { room: room.clientWidth, size: parseFloat(getComputedStyle(room).fontSize), widths: l.map(of) };
    });
    expect(m.size).toBeGreaterThanOrEqual(13);
    expect(m.size).toBeLessThanOrEqual(18);
    for (const w of m.widths) expect(w).toBeLessThanOrEqual(m.room + 2); // what was measured is what is drawn
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({ path: `test-results/q-${i}-${width}.png`, clip: { x: 0, y: 0, width: Math.min(width, 900), height: 260 } });
  }
});

test('a holiday shows its own line', async ({ page }) => {
  const own: Record<string, string> = JSON.parse(readFileSync('app/src/lib/holiday-quotes.json', 'utf8'));
  await signUp(page, `holiday+${Date.now()}@example.com`);
  const days: [string, number, number, number][] = [['christmasEve', 2026, 11, 24], ['christmas', 2026, 11, 25], ['newYearsEve', 2026, 11, 31], ['newYear', 2027, 0, 1], ['easter', 2027, 2, 28]];
  for (const [name, y, m, d] of days.filter(([n]) => own[n])) {
    // Only the calendar day changes, not the time: the login would look expired.
    await page.addInitScript(([y, m, d]) => {
      Date.prototype.getFullYear = () => y;
      Date.prototype.getMonth = () => m;
      Date.prototype.getDate = () => d;
    }, [y, m, d]);
    await page.reload();
    await expect(page.locator('.me + .quote')).toHaveText(own[name]);
    await page.screenshot({ path: `test-results/holiday-${name}.png`, clip: { x: 0, y: 0, width: 390, height: 200 } });
  }
});

// Chromium on Linux rounds each letter's width when it draws small text: lines came out ~4% wider than measured,
// past their room on a 320 px screen. Drawn letters widened on purpose here do the same on any computer.
test('a line drawn wider than it was measured still fits its room', async ({ page }) => {
  await page.addInitScript(() => document.addEventListener('DOMContentLoaded', () =>
    document.head.append(Object.assign(document.createElement('style'), { textContent: '.quote .line { letter-spacing: 0.05em; }' }))));
  await page.setViewportSize({ width: 320, height: 760 });
  await signUp(page, `quotewide+${Date.now()}@example.com`);
  const quote = page.locator('.me + .quote');
  await expect(quote).toBeVisible();
  await page.waitForTimeout(100);
  const m = await quote.evaluate((p) => {
    const room = p.querySelector('.room')!;
    const of = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect().width; };
    return { room: room.clientWidth, widths: [...p.querySelectorAll('.line')].map(of) };
  });
  expect(m.widths.length).toBeGreaterThan(1);
  for (const w of m.widths) expect(w).toBeLessThanOrEqual(m.room + 2);
});
