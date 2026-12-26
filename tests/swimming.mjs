import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : 'msedge',
  args: ['--enable-gpu', '--enable-unsafe-swiftshader'],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 640 }, hasTouch: true });
  p.setDefaultTimeout(90000);
  const errors = [];
  p.on('pageerror', (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      errors.push(m.text());
      console.log(m.text().slice(0, 400));
    }
  });
  await p.addInitScript(() =>
    localStorage.setItem(
      'lost-world-expedition-v1',
      JSON.stringify({
        prefs: { quality: 'Low', automatic: false, muted: true, audioChosen: true, lock: false },
      }),
    ),
  );
  await p.route('**/src/game/Player.tsx*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'const p = body.current.translation();',
      'window.moveToBank=(x,z,y=groundAt(x,z)+.96)=>{body.current.setTranslation({x,y,z},true);body.current.setNextKinematicTranslation({x,y,z});vel.current={x:0,y:0,z:0}};window.actor=explorer.root;window.keys=input;const p=body.current.translation();',
    );
    await route.fulfill({ response, body });
  });
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5174/');
  await p.getByRole('button', { name: 'Enter the world' }).click();
  await p.locator('.hud').waitFor();
  const shot = (name) => p.screenshot({ path: join(tmpdir(), name + '.png') });
  const marker = p.locator('.contact-marker:visible').first();
  await marker.waitFor();
  await shot('lw-badges');
  await marker.tap();
  await p.locator('.contact-link').waitFor();
  assert.equal(await p.locator('.contact-link').getAttribute('target'), '_blank');
  await shot('lw-contact');
  await p.getByText('Continue exploring').click();
  await p.keyboard.down('w');
  await p.locator('.contact-prompt').waitFor({ timeout: 8000 });
  await p.keyboard.up('w');
  await p.keyboard.press('e');
  await p.locator('.contact-link').waitFor();
  await p.keyboard.press('Escape');
  await p.locator('.hud').waitFor();
  console.log('Contact tap and approach passed.');
  const move = (x, z, y) => p.evaluate(([x, z, y]) => window.moveToBank(x, z, y), [x, z, y]);
  const phase = (name) =>
    p.waitForFunction((name) => window.actor.userData.motion === name, name, { timeout: 9000 });
  await move(14.2, 18.5, 2.32);
  await p.waitForTimeout(650);
  await phase('Idle');
  await move(9.5, -28.5);
  await phase('Tread');
  await p.evaluate(() => {
    window.keys.pitch = -0.4;
  });
  await p.waitForTimeout(850);
  await shot('lw-tread');
  await p.keyboard.down('w');
  await phase('Swim');
  await p.waitForTimeout(900);
  const stats = await p.evaluate(async () => {
    const a = window.actor;
    let low = Infinity,
      high = -Infinity,
      head = Infinity;
    const z = a.position.z;
    for (let i = 0; i < 45; i++) {
      await new Promise(requestAnimationFrame);
      const pos = (n) => a.getObjectByName('mixamorig' + n).matrixWorld.elements[13];
      const level = pos('LeftHand');
      low = Math.min(low, level);
      high = Math.max(high, level);
      head = Math.min(head, pos('HeadTop_End'));
    }
    return { low, high, head, travel: z - a.position.z };
  });
  console.log(stats);
  await shot('lw-swim');
  await p.keyboard.up('w');
  assert(stats.high - stats.low > 0.28 && stats.head > -0.65 && stats.travel > 0.6);
  await phase('Tread');
  for (const k of ['a', 'd']) {
    await move(9.5, -28.5);
    await phase('Tread');
    await p.keyboard.down(k);
    await phase('Swim');
    await phase('Walk');
    await p.keyboard.up(k);
  }
  console.log('Bridge, tread, crawl, arm and head heights, both shores passed.');
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
