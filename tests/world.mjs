// Integration checks for the Vite development build. Override only the celestial
// clock in this browser session so a full lighting pass doesn't take 21 minutes.
import { chromium } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  channel: process.env.CHROME_PATH ? undefined : 'msedge',
  executablePath: process.env.CHROME_PATH,
  args: ['--enable-unsafe-swiftshader'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 920, height: 540 } });
  page.setDefaultTimeout(120000);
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
  await page.addInitScript(() => {
    localStorage.setItem(
      'lost-world-expedition-v1',
      JSON.stringify({
        prefs: { lock: false, quality: 'High', automatic: false, muted: true, audioChosen: true },
        found: ['gate'],
        checkpoint: 'gate',
      }),
    );
    window.testClock = 450;
  });
  await page.route('**/src/game/SkyCycle.tsx*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /const t\s*=\s*time\.current\b/,
      'const t = window.testClock ?? time.current',
    );
    await route.fulfill({ response, body });
  });
  await page.goto(process.env.GAME_URL || 'http://127.0.0.1:5174');
  await page.getByRole('button', { name: 'Enter the world' }).click();
  await page.locator('.hud').waitFor();
  await page.waitForTimeout(1600);
  console.log('High quality initialized.');
  const result = await page.evaluate(async () => {
    const resources = performance.getEntriesByType('resource');
    const source = (part) => resources.find((r) => r.name.includes(part))?.name;
    const { input, useGame } = await import(source('/src/store.ts'));
    const { _roots } = await import(source('/@react-three_fiber.js'));
    const { scene, gl } = [..._roots.values()][0].store.getState();
    const { sunAt, cycleLength, dayLength, nightLength } = await import(
      source('/src/game/SkyCycle.tsx')
    );
    const { RiverSimulation } = await import(source('/src/game/riverSimulation.ts'));
    const { groundAt, riverX, riverLevel, chest, treasure, zones } = await import(
      source('/src/config/expedition.ts')
    );
    function verify(test, msg) {
      if (!test) throw Error(msg);
    }
    const player = scene.getObjectByName('Expedition leader');
    verify(
      Math.hypot(player.position.x, player.position.z - 2.75) < 0.2,
      'checkpoint restoration failed',
    );
    verify(dayLength === 900 && nightLength === 360 && cycleLength === 1260, 'duration');
    for (let t = 0; t <= 1260; t++) {
      const a = sunAt(t),
        b = sunAt(t + 0.1);
      verify(
        Math.abs(a.light - b.light) < 0.004 && Math.abs(a.height - b.height) < 0.001,
        'time discontinuity at ' + t,
      );
    }
    verify(sunAt(450).light === 1 && sunAt(1080).light === 0, 'sun intensities');
    const water = new RiverSimulation(),
      x = riverX(0);
    water.disturb(x, 0, 1);
    water.advance(0.1);
    verify(
      water.surface(x, 0) > riverLevel && water.surface(x + 0.5, 0) > riverLevel,
      'wave propagation',
    );
    for (let t = 0; t < 100; t++) water.advance(0.1);
    verify(
      Math.abs(water.surface(x, 0) - riverLevel) < 0.01 && water.height.every(Number.isFinite),
      'unstable water',
    );
    for (const z of [30.5, 18.5])
      for (const sign of [-1, 1])
        for (const d of [-1.5, 0, 1.5]) {
          verify(groundAt(riverX(z) + 6.2 * sign, z + d) > 1.11, 'bridge approach ' + z);
        }
    const stones = [],
      trees = [];
    scene.traverse((o) => {
      if (!o.isInstancedMesh || !['stone', 'trunk', 'culm', 'vine'].includes(o.name)) return;
      const a = o.userData.placements ?? o.instanceMatrix.array;
      for (let i = 0; i < a.length / 16; i++) {
        const m = a.subarray(i * 16, i * 16 + 16);
        const x = m[12],
          y = m[13],
          z = m[14];
        if (o.name === 'stone') {
          stones.push({ x, y, z, bottom: y - m[5] / 2, top: y + m[5] / 2 });
          continue;
        }
        const base = { x: x - m[4] / 2, y: y - m[5] / 2, z: z - m[6] / 2 };
        const end = { x: x + m[4] / 2, y: y + m[5] / 2, z: z + m[6] / 2 };
        trees.push({ base, end, rooted: base.y <= groundAt(base.x, base.z) + 0.002 });
      }
    });
    for (const site of [zones[0], zones[3]])
      for (const side of [-1, 1])
        for (const row of site.form === 'gate' ? [0] : [0, 1]) {
          const x = site.x + 2.55 * side,
            z = site.z - 3 - 3.8 * row;
          const blocks = stones
            .filter((s) => Math.abs(s.x - x) < 0.01 && Math.abs(s.z - z) < 0.01)
            .sort((a, b) => a.y - b.y);
          verify(blocks.length === 8, 'pillar stack');
          let top = groundAt(x, z);
          for (const block of blocks) {
            verify(block.bottom < top + 0.002, 'pillar gap');
            top = block.top;
          }
          verify(top >= groundAt(site.x, site.z) + 5.82, 'unsupported lintel');
        }
    verify(trees.filter((t) => t.rooted).length > 500, 'missing tree roots');
    // Trace each fork back to an anchored trunk. Segment origins may meet
    // the middle of a sloping limb, so compare against its whole centreline.
    const supported = new Set(trees.filter((tree) => tree.rooted));
    const cells = new Map();
    function cell(x, z) {
      return Math.floor(x / 8) * 100 + Math.floor(z / 8);
    }
    function index(tree) {
      const { base: a, end: b } = tree;
      const steps = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 3) || 1;
      for (let i = 0; i <= steps; i++) {
        const key = cell(a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps);
        if (!cells.has(key)) cells.set(key, new Set());
        cells.get(key).add(tree);
      }
    }
    function attached(p) {
      for (const offset of [-101, -100, -99, -1, 0, 1, 99, 100, 101]) {
        for (const { base: a, end: b } of cells.get(cell(p.x, p.z) + offset) || []) {
          const x = b.x - a.x,
            y = b.y - a.y,
            z = b.z - a.z;
          const t = ((p.x - a.x) * x + (p.y - a.y) * y + (p.z - a.z) * z) / (x * x + y * y + z * z);
          if (
            t >= -0.001 &&
            t <= 1.001 &&
            Math.hypot(a.x + t * x - p.x, a.y + t * y - p.y, a.z + t * z - p.z) < 0.002
          )
            return true;
        }
      }
      return false;
    }
    supported.forEach(index);
    for (let pass = 0; pass < 5 && supported.size < trees.length; pass++) {
      for (const tree of trees) {
        if (!supported.has(tree) && (attached(tree.base) || attached(tree.end))) {
          supported.add(tree);
          index(tree);
        }
      }
    }
    verify(supported.size === trees.length, trees.length - supported.size + ' unsupported branches');
    const state = useGame.getState();
    for (const target of [chest, treasure]) {
      state.set({ target });
      state.interact();
      verify(
        !useGame.getState().hasMap && !useGame.getState().won && useGame.getState().screen === 'play',
        'early chest opened',
      );
    }
    state.set({ target: null });
    window.testScene = { scene, input, useGame };
    return {
      segments: trees.length,
      roots: trees.filter((t) => t.rooted).length,
      time: useGame.getState().daylight,
      reflection: gl.extensions.has('EXT_color_buffer_float'),
    };
  });
  console.log(
    'Gate, temple, tree anchors, checkpoints, bridges, locked chests, cycle and water passed.',
    result,
  );
  assert.equal(result.time, 450);
  await page.screenshot({ path: join(tmpdir(), 'lw-noon.png') });
  await page.evaluate(() => {
    const { input } = window.testScene;
    input.yaw = -Math.PI / 2;
    input.pitch = -0.32;
  });
  await page.keyboard.down('w');
  try {
    await page.waitForFunction(() => window.testScene.useGame.getState().position.x > 5.1, undefined, {
      timeout: 40000,
    });
  } finally {
    await page.keyboard.up('w');
  }
  await page.waitForTimeout(950);
  await page.screenshot({ path: join(tmpdir(), 'lw-river.png') });
  if (result.reflection)
    assert.equal(
      await page.evaluate(
        () => window.testScene.scene.getObjectByName('Mistfall river').material.uniforms.live.value,
      ),
      1,
    );
  await page.evaluate(() => (window.testClock = 1080));
  await page.waitForFunction(() => window.testScene.useGame.getState().daylight === 1080);
  await page.waitForTimeout(950);
  await page.screenshot({ path: join(tmpdir(), 'lw-night.png') });
  // Check the completed map on a short viewport without walking the trail twice.
  await page.setViewportSize({ width: 800, height: 500 });
  await page.evaluate(async () => {
    const { useGame } = window.testScene;
    const { zones } = await import(
      performance.getEntriesByType('resource').find((r) => r.name.includes('/src/config/expedition.ts'))
        .name
    );
    useGame.getState().set({
      found: zones.map((z) => z.id),
      hasMap: true,
      won: true,
      checkpoint: 'treasure',
      screen: 'victory',
    });
  });
  await page.getByRole('heading', { name: 'The Heart of the Sun' }).waitFor();
  await page.waitForTimeout(650);
  assert(await page.locator('.quest-panel').evaluate((el) => el.scrollHeight <= el.clientHeight + 1));
  await page.screenshot({ path: join(tmpdir(), 'lw-compact.png') });
  assert.deepEqual(errors, []);
  console.log('Midday, river and night views rendered without browser errors.');
} finally {
  await browser.close();
}
