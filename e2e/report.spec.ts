import { devices, expect, test } from '@playwright/test';
import { signUp, sql } from './helpers.ts';

// A small red square, as a screenshot.
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAFklEQVR4nGM4pq9PEmIY1TCqYfhqAADUQSQQ1CkboAAAAABJRU5ErkJggg==', 'base64');

test('a problem is reported in the app, with a few questions and a screenshot', async ({ page }) => {
  const t = Date.now();
  const email = `report+${t}@example.com`;
  await signUp(page, email);
  await page.goto('/#/profile');
  await page.getByRole('link', { name: 'Report a problem' }).click();
  await expect(page.getByRole('heading', { name: 'Report a problem' })).toBeVisible();
  // Not the founder: no list of everyone's reports.
  await expect(page.getByRole('link', { name: /Reported problems/ })).toHaveCount(0);

  const send = page.getByRole('button', { name: 'Send' });
  await expect(send).toBeDisabled();
  await expect(page.getByText(/or paste one/)).toBeHidden(); // a phone: pasting works but isn't advertised
  await page.getByLabel('What went wrong?').fill(`The weight didn’t save ${t}`);
  await page.getByRole('button', { name: 'Logging' }).click();
  await page.getByLabel('What did you expect instead?').fill('To see 12 kg');
  await page.getByRole('button', { name: 'Every time' }).click();
  // A damaged file says so, instead of waiting forever.
  await page.getByLabel('Add a screenshot').setInputFiles({ name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('not an image') });
  await send.click();
  await expect(page.getByText('This image can’t be read. Try a JPEG or PNG.')).toBeVisible({ timeout: 15_000 });
  await page.getByRole('button', { name: 'Remove screenshot 1' }).click();
  await page.getByLabel('Add a screenshot').setInputFiles({ name: 'shot.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByAltText('Screenshot 1')).toBeVisible();
  // An error the app ran into goes with it.
  await page.evaluate(() => setTimeout(() => { throw new Error('Boom for the test'); }));
  await page.getByText('Also sent, to help find the problem').click();
  await page.screenshot({ path: 'test-results/r-form.png', fullPage: true });
  await send.click();

  await expect(page.getByText('Thanks, it’s sent.')).toBeVisible();
  const mine = page.locator('.card', { hasText: `The weight didn’t save ${t}` });
  await expect(mine.getByText('Sent', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/r-sent.png' });
  const row = sql(`select r.place || '|' || r.expected || '|' || r.how_often || '|' || cardinality(r.screenshots) || '|' || (r.app_version is not null) || '|' || array_to_string(r.errors, ' ')
    from public.problem_reports r join auth.users u on u.id = r.user_id where u.email = '${email}'`);
  expect(row).toMatch(/^log\|To see 12 kg\|always\|1\|true\|.*Boom for the test/);
  expect(sql(`select count(*) from storage.objects o join auth.users u on split_part(o.name, '/', 1) = u.id::text where o.bucket_id = 'report-screenshots' and u.email = '${email}'`)).toBe('1');
});

test.describe('on a computer', () => {
const { defaultBrowserType: _, ...computer } = devices['Desktop Chrome'];
test.use(computer);
test('a screenshot can be pasted or dropped; text pasted in a field stays text', async ({ page }) => {
  await signUp(page, `paste+${Date.now()}@example.com`);
  await page.goto('/#/report');
  await expect(page.getByRole('heading', { name: 'Report a problem' })).toBeVisible();
  await expect(page.getByText(/or paste one/)).toBeVisible(); // a computer: the hint shows

  // Fires a paste (or a drop) holding a picture, and text if given, on an element.
  const fire = (kind: 'paste' | 'drop', on: string, o: { text?: string; file?: 'png' | 'txt' }) =>
    page.evaluate(([kind, on, o, b64]) => {
      const dt = new DataTransfer();
      if (o.text) dt.setData('text/plain', o.text);
      if (o.file === 'png') dt.items.add(new File([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], 'image.png', { type: 'image/png' }));
      if (o.file === 'txt') dt.items.add(new File(['hi'], 'notes.txt', { type: 'text/plain' }));
      const el = document.querySelector(on)!;
      if (kind === 'paste') el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
      else for (const t of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true, cancelable: true }));
    }, [kind, on, o, PNG.toString('base64')] as const);

  // A spreadsheet cell copied into a text field: text and a picture on the clipboard. Only the text is meant.
  await fire('paste', '#what', { text: 'A cell', file: 'png' });
  await expect(page.getByAltText('Screenshot 1')).toHaveCount(0);
  // A screenshot pasted anywhere, even in a text field.
  await fire('paste', '#what', { file: 'png' });
  await expect(page.getByAltText('Screenshot 1')).toBeVisible();
  await fire('paste', 'h1', { file: 'png' });
  await expect(page.getByAltText('Screenshot 2')).toBeVisible();
  // Dropped on the page.
  await fire('drop', 'h1', { file: 'txt' });
  await expect(page.getByText('Only pictures.')).toBeVisible();
  await fire('drop', 'h1', { file: 'png' });
  await expect(page.getByAltText('Screenshot 3')).toBeVisible();
  await expect(page.getByLabel('Add a screenshot')).toHaveCount(0);
  await fire('paste', 'h1', { file: 'png' });
  await expect(page.getByText('Up to 3 screenshots.')).toBeVisible();
  await expect(page.getByAltText('Screenshot 4')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/r-pasted.png', fullPage: true });
  await page.getByRole('button', { name: 'Remove screenshot 3' }).click();
  await expect(page.getByText('Up to 3 screenshots.')).toHaveCount(0);
  await page.screenshot({ path: 'test-results/r-paste-hint.png', fullPage: true });
  // While a file is dragged over the page, the tile says where it goes.
  const drag = (t: string) => page.evaluate((t) => { const dt = new DataTransfer(); dt.items.add(new File(['x'], 'a.png', { type: 'image/png' })); document.body.dispatchEvent(new DragEvent(t, { dataTransfer: dt, bubbles: true })); }, t);
  await drag('dragenter');
  await expect(page.getByText('Drop here')).toBeVisible();
  await page.locator('.shots').screenshot({ path: 'test-results/r-drop-here.png' });
  await drag('dragleave');
  await expect(page.getByText('Drop here')).toHaveCount(0);
});
});
