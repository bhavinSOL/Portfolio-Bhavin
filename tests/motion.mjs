import { chromium } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'msedge',
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1030, height: 610 } });
  page.setDefaultTimeout(120000);
  const errors = [],
    late = [];
  let ready = false;
  page.on('pageerror', (error) => {
    errors.push(error.message);
    console.error(error.message);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  page.on('request', (r) => {
    if (ready && /\.(glb|webp|jpg|bin)(\?|$)/.test(r.url())) late.push(r.url());
  });
  await page.addInitScript(() => {
    localStorage.setItem(
      'lost-world-expedition-v1',
      JSON.stringify({
        prefs: { quality: 'Low', lock: false, automatic: false, muted: true, audioChosen: true },
      }),
    );
  });
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5174');
  await page.getByRole('button', { name: 'Enter the world' }).click();
  await page.locator('.hud').waitFor();
  ready = true;
  const stats = await page.evaluate(async () => {
    const resources = performance.getEntriesByType('resource');
    const { _roots } = await import(
      resources.find((r) => r.name.includes('/@react-three_fiber.js')).name
    );
    const { scene, gl } = Array.from(_roots.values())[0].store.getState();
    const player = scene.getObjectByName('Expedition leader');
    const forest = scene.getObjectByName('Rainforest chunks');
    const count = (tag) =>
      forest.children.filter((m) => m.visible && m.name.includes(tag)).reduce((n, m) => n + m.count, 0);
    let skins = 0;
    player.traverse((o) => {
      if (o.isSkinnedMesh) skins++;
    });
    const start = player.position.clone();
    const track = (window.tracking = { phases: [], maxHeight: 0, leastTrees: Infinity, player, start });
    function check() {
      const phase = player.userData.motion;
      if (track.phases.at(-1) !== phase) track.phases.push(phase);
      track.maxHeight = Math.max(track.maxHeight, player.position.y - start.y);
      track.leastTrees = Math.min(track.leastTrees, count('island'));
      requestAnimationFrame(check);
    }
    check();
    return {
      skins,
      pack: !!player.getObjectByName('Trail pack'),
      trees: count('island'),
      rocks: count('rock'),
      ferns: count('fern'),
      close: count('close'),
      distant: count('distant'),
      triangles: gl.info.render.triangles,
      calls: gl.info.render.calls,
    };
  });
  console.log('First playable scene', stats);
  assert(
    stats.pack &&
      stats.skins >= 6 &&
      stats.trees &&
      stats.rocks &&
      stats.ferns &&
      stats.close &&
      stats.distant,
  );
  await page.waitForTimeout(350);
  await page.screenshot({ path: join(tmpdir(), 'trail-start.png') });
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.tracking.phases.includes('Land'), undefined, {
    timeout: 14000,
  });
  await page.waitForTimeout(550);
  await page.keyboard.down('w');
  await page.waitForFunction(() => window.tracking.phases.includes('Walk'));
  await page.keyboard.down('Shift');
  await page.waitForFunction(() => window.tracking.phases.includes('Run'));
  await page.keyboard.up('Shift');
  await page.keyboard.up('w');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(2300);
  await page.keyboard.up('ArrowRight');
  const result = await page.evaluate(() => {
    const { phases, maxHeight, leastTrees } = window.tracking;
    return { phases, maxHeight, leastTrees };
  });
  console.log('Motion and streaming', result, 'late assets', late);
  for (const p of ['Idle', 'Launch', 'Air', 'Land', 'Walk', 'Run'])
    assert(result.phases.includes(p), p);
  assert(result.maxHeight > 1 && result.maxHeight < 1.6 && result.leastTrees > 0);
  assert.deepEqual(late, []);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
