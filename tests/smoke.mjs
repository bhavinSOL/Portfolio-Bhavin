import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from '@playwright/test';
import { walkRemainingTrail } from './walk-trail.mjs';

const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'msedge',
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: ['--enable-unsafe-swiftshader'],
});
const base = process.env.GAME_URL || 'http://127.0.0.1:5174';
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  page.setDefaultTimeout(120000);
  const linkedin = 'https://www.linkedin.com/in/bhavin-parmar-2b7a362b0';
  const trackTabs = async (tab) => {
    const opened = [];
    await tab.context().route('https://www.linkedin.com/**', (route) => {
      opened.push(route.request().url());
      return route.fulfill({ contentType: 'text/html', body: '<title>Local test</title>' });
    });
    tab.context().on('page', (child) =>
      child
        .waitForLoadState()
        .then(() => child.close())
        .catch(() => {}),
    );
    return opened;
  };
  const opened = await trackTabs(page);
  page.on('pageerror', (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.error('Browser:', m.text());
    }
  });
  await page.goto(base);
  await page.getByRole('button', { name: 'Enter the world' }).waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1100);
  await page.screenshot({
    path: join(tmpdir(), 'lost-world-title.jpg'),
    type: 'jpeg',
    quality: 83,
  });
  await page.getByRole('button', { name: 'Field guide' }).click();
  await page.getByRole('button', { name: /Journal/ }).click();
  assert.equal(await page.getByText('Undiscovered location', { exact: true }).count(), 6);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Open settings' }).click();
  await page.getByLabel('Capture mouse').uncheck();
  await page.getByLabel('Graphics quality').selectOption('Low');
  await page.getByLabel('Show frame rate').check();
  await page.keyboard.press('Escape');
  console.log('Title, field guide and graphics settings passed.');
  await page.setViewportSize({ width: 800, height: 500 });
  await page.getByRole('button', { name: 'Enter the world' }).click();
  await page.getByRole('button', { name: 'Pause expedition', exact: true }).waitFor();
  await page.locator('.hud').waitFor();
  const canvas = page.locator('.gamecanvas canvas');
  const surface = await canvas.evaluate((el) => ({
    width: el.width,
    height: el.height,
    cssWidth: el.clientWidth,
    cssHeight: el.clientHeight,
  }));
  assert(surface.width > 0 && surface.height > 0 && surface.cssHeight > 0);
  console.log('3D drawing surface', surface);
  await page.waitForTimeout(850);
  await page.screenshot({ path: join(tmpdir(), 'lw-explorer.png') });
  await page.keyboard.press('m');
  await page.getByRole('heading', { name: 'Expedition map' }).waitFor();
  await page.screenshot({ path: join(tmpdir(), 'lw-map.png') });
  await page.keyboard.press('m');
  await page.keyboard.down('w');
  try {
    await page.locator('.interact').getByText('The Overgrown Gate').waitFor({ timeout: 100000 });
  } finally {
    await page.keyboard.up('w');
  }
  await canvas.screenshot({
    path: join(tmpdir(), 'lost-world-game.jpg'),
    type: 'jpeg',
    quality: 82,
  });
  console.log('Walked from spawn to the gate.', await page.locator('.hud-bottom').innerText());
  await page.keyboard.press('e');
  await page.getByRole('heading', { name: 'A world built on curiosity' }).waitFor();
  await page.getByRole('button', { name: 'Continue exploring' }).click();
  if (process.env.WALK_TRAIL === '1') await walkRemainingTrail(page);
  await page.keyboard.press('Escape');
  await page.getByRole('heading', { name: 'Expedition paused' }).waitFor();
  await page.getByRole('button', { name: 'Restart exploration' }).click();
  await page.getByRole('button', { name: 'Restart expedition', exact: true }).click();
  await page.locator('.hud').waitFor();
  assert.match(await page.locator('.hud-bottom').innerText(), /0\s*\/\s*6/);
  console.log('3D interaction, pause, resume and restart passed.');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Return to title' }).click();
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Enter the world' }).waitFor();
  assert.deepEqual(opened, process.env.WALK_TRAIL === '1' ? [linkedin] : []);
  await page.close();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await mobile.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === 'webgl2' ? null : get.call(this, kind, ...args);
    };
  });
  const fallbackTabs = await trackTabs(mobile);
  await mobile.goto(base);
  await mobile.getByRole('button', { name: 'Enter the world' }).waitFor();
  assert(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await mobile.getByRole('button', { name: 'Enter the world' }).click();
  for (let i = 0; i < 6; i++) {
    if (i) await mobile.getByRole('button', { name: 'Next trail' }).click();
    await mobile.getByRole('button', { name: 'Explore relic' }).click();
    await mobile.getByText(i + 1 + ' of 6 discovered').waitFor();
    if (i === 4) {
      const pdf = mobile.getByRole('link', { name: /Open résumé/ });
      assert.equal(await pdf.getAttribute('target'), '_blank');
      const file = await mobile.request.get(new URL(await pdf.getAttribute('href'), base).href);
      assert.equal((await file.body()).subarray(0, 5).toString(), '%PDF-');
    }
    if (i === 5) assert.equal(await mobile.locator('.contact-link[target="_blank"]').count(), 5);
    await mobile.getByRole('button', { name: 'Continue exploring' }).click();
  }
  await mobile.getByRole('button', { name: /Open the cartographer/ }).click();
  await mobile.getByRole('button', { name: 'Return to trail' }).click();
  assert.deepEqual(fallbackTabs, []);
  await mobile.getByRole('button', { name: /Follow the map/ }).click();
  await mobile.getByRole('heading', { name: 'The Heart of the Sun' }).waitFor();
  assert.equal(await mobile.locator('.reward-link').getAttribute('href'), linkedin);
  await mobile.waitForTimeout(650);
  assert.deepEqual(fallbackTabs, [linkedin]);
  await mobile.reload();
  assert.equal(
    await mobile.evaluate(
      () => JSON.parse(localStorage.getItem('lost-world-expedition-v1')).found.length,
    ),
    6,
  );
  assert.deepEqual(errors, []);
  console.log('Mobile layout, no-WebGL fallback, all six archives and saved progress passed.');
} finally {
  await browser.close();
}
