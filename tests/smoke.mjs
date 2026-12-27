// Smoke test of the built site: npm run build && npm test
import assert from 'node:assert/strict';
import { preview } from 'vite';
import { chromium } from 'playwright';

const server = await preview({ preview: { port: 4173 } });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();

try {
  for (const [name, width, height] of [['desktop', 1280, 800], ['mobile', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    // tests must not touch the real visitor counter
    await page.route('**/countapi.mileshilliard.com/**', (r) => r.fulfill({ json: { value: 1 } }));
    await page.goto(url);

    await page.getByRole('button', { name: /^Aqua,/ }).waitFor();
    const mute = page.getByRole('button', { name: 'Mute sounds' });
    await mute.click();
    await page.reload();
    assert.equal(await mute.getAttribute('aria-pressed'), 'true', 'mute is remembered');

    // skip the fish intro, then cross the 900px breakpoint both ways
    await page.keyboard.press('Escape');
    for (const w of [1000, 800, width]) {
      await page.setViewportSize({ width: w, height });
      await page.waitForTimeout(400);
    }
    assert.deepEqual(errors, [], 'no page errors');
    console.log(`ok ${name}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
