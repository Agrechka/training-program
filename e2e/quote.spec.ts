import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { signUp } from './helpers.ts';

test('the line of the day fills its lines on every screen', async ({ page }) => {
  const lines: string[] = JSON.parse(readFileSync('app/src/lib/quotes.json', 'utf8'));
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
