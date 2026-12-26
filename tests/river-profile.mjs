import { chromium } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH,
  channel: process.env.CHROME_PATH ? undefined : 'msedge',
  args: ['--enable-gpu', '--enable-unsafe-swiftshader'],
});
const quality = process.env.TIER || 'Low',
  errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 1366, height: 601 } });
  p.setDefaultTimeout(120000);
  p.on('pageerror', (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  p.on('console', (m) => {
    if (m.type() === 'error') {
      console.error(m.text().slice(0, 600));
      errors.push(m.text());
    }
  });
  await p.addInitScript((quality) => {
    localStorage.setItem(
      'lost-world-expedition-v1',
      JSON.stringify({
        prefs: { automatic: false, quality, lock: false, muted: true, audioChosen: true, fps: true },
      }),
    );
    window.clockAt = 450;
  }, quality);
  await p.route('**/src/game/SkyCycle.tsx*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(
        /const t\s*=\s*time\.current\b/,
        'const t = window.clockAt ?? time.current',
      ),
    });
  });
  await p.route('**/src/game/Player.tsx*', async (route) => {
    const response = await route.fetch();
    await route.fulfill({
      response,
      body: (await response.text()).replace(/:\s*spawn;/, ': {x:9.5,z:-28.5};'),
    });
  });
  // Only expose the selector in this test tab. Use the same geometry and
  // camera projection as the playable build for the coverage sweep below.
  await p.route('**/src/game/environment.ts*', async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      'scenery.build();',
      'window.selectTerrain=updateTerrain; scenery.build();',
    );
    await route.fulfill({ response, body });
  });
  await p.goto(process.env.GAME_URL || 'http://127.0.0.1:5174');
  await p.getByRole('button', { name: 'Enter the world' }).click();
  await p.locator('.hud').waitFor();
  console.log(
    await p.evaluate(async () => {
      const resources = performance.getEntriesByType('resource'),
        src = (k) => resources.find((r) => r.name.includes(k)).name;
      const { input, useGame } = await import(src('/src/store.ts'));
      const { _roots } = await import(src('/@react-three_fiber.js'));
      const root = [..._roots.values()][0].store.getState(),
        { gl, scene, camera } = root;
      const ctx = gl.getContext(),
        dbg = ctx.getExtension('WEBGL_debug_renderer_info');
      const avatar = scene.getObjectByName('Expedition leader');
      input.yaw = -0.74;
      input.pitch = -0.13;
      const counts = {};
      const render = gl.renderBufferDirect.bind(gl);
      gl.renderBufferDirect = function (cam, s, g, m, o, group) {
        if (cam === camera && o.isMesh) {
          const n = o.name.replace(/\d+/g, '') || o.type;
          counts[n] =
            (counts[n] || 0) +
            (Math.min(g.drawRange.count, g.index?.count || g.attributes.position.count) *
              (o.isInstancedMesh ? o.count : 1)) /
              3;
        }
        return render(cam, s, g, m, o, group);
      };
      window.bench = { root, avatar, input, useGame, counts };
      return [
        dbg && ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL),
        avatar.position.toArray(),
        gl.domElement.width,
        gl.domElement.height,
      ];
    }),
  );
  await p.waitForTimeout(2500);
  for (const [phase, angle, time] of [
    ['bank', -0.74, 450],
    ['dark', -0.74, 1080],
    ['cross', 1.66, 105],
  ]) {
    const result = await p.evaluate(
      async ({ angle, time }) => {
        const {
          root: { gl, camera, scene },
          avatar,
          input,
          counts,
        } = window.bench;
        window.clockAt = time;
        input.yaw = angle;
        const raf = () => new Promise(requestAnimationFrame);
        for (let i = 0; i < 10; i++) await raf();
        for (const n in counts) counts[n] = 0;
        const frame = gl.info.render.frame,
          start = performance.now(),
          times = [];
        let a = start;
        for (let i = 0; i < 42; i++) {
          await raf();
          const now = performance.now();
          times.push(now - a);
          a = now;
        }
        return {
          resolution: [gl.domElement.width, gl.domElement.height],
          fps: +(42000 / (a - start)).toFixed(1),
          p95: Math.round(times.sort((a, b) => a - b)[39]),
          calls: gl.info.render.calls,
          tri: gl.info.render.triangles,
          position: avatar.position.toArray(),
          eye: camera.position.toArray(),
          tiles: scene.getObjectsByProperty('name', 'Forest floor').filter((m) => m.visible).length,
          top: Object.entries(counts)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 14)
            .map(([k, n]) => [k, Math.round(n / 42)]),
        };
      },
      { angle, time },
    );
    console.log(phase, JSON.stringify(result));
    await p.screenshot({ path: join(tmpdir(), 'river-' + phase + '.png') });
    assert(result.tiles && result.position[1] > -3.3);
  }
  const coverage = await p.evaluate(async () => {
    const {
      root: { scene, camera },
      avatar,
    } = window.bench;
    const src = performance
      .getEntriesByType('resource')
      .find((r) => r.name.includes('/src/config/expedition.ts')).name;
    const { groundAt, segments, extent, riverX } = await import(src);
    const floor = scene.getObjectByName('Forest floor');
    const river = scene.getObjectByName('Mistfall river');
    if (!floor.visible || !river.visible || river.geometry.drawRange.count === 0)
      throw Error('Missing river or land');
    const probe = camera.clone(),
      step = (extent * 2) / segments;
    const geometry = floor.geometry,
      indices = geometry.index.array;
    let poses = 0;
    // Test both sides of tile boundaries, the river and the edges of the walkable area.
    for (const z of [
      -114, -100.81, -86.39, -57.61, -43.19, -28.81, -28.79, -14.41, -0.01, 0, 0.01, 14.39, 18.5, 28.81,
      30.5, 42, 57.61, 86.39, 100.81, 114,
    ]) {
      for (const x of [
        -114,
        -72.01,
        -57.59,
        -0.01,
        0,
        0.01,
        riverX(z) - 4,
        riverX(z),
        riverX(z) + 4,
        14.39,
        14.41,
        43.21,
        72.01,
        114,
      ]) {
        const yaw = poses * 2.4;
        probe.position.set(x, groundAt(x, z) + 2.2, z);
        probe.rotation.set(-0.22, yaw, 0, 'YXZ');
        window.selectTerrain(probe, 52);
        const present = new Set();
        for (let i = 0; i < geometry.drawRange.count; i += 6) present.add(indices[i]);
        for (const [dx, dz] of [
          [0, 0],
          [0, 4],
          [0, -4],
          [4, 0],
          [-4, 0],
        ]) {
          const first =
            Math.floor((x + dx + extent) / step) +
            Math.floor((z + dz + extent) / step) * (segments + 1);
          if (!present.has(first)) throw Error('Gap near ' + [x, z, dx, dz]);
        }
        poses++;
      }
    }
    window.selectTerrain(camera, 52);
    return { poses, checkedCells: poses * 5, player: avatar.position.toArray() };
  });
  console.log('Terrain continuity', coverage);
  if (process.env.COST) {
    await p.exposeFunction('report', (d) => console.log(d));
    await p.evaluate(async () => {
      const {
        root: { gl, scene },
        input,
      } = window.bench;
      const orig = gl.renderBufferDirect.bind(gl);
      let skip = () => false;
      gl.renderBufferDirect = function (...args) {
        if (!skip(args[4])) return orig(...args);
      };
      const frame = () => new Promise(requestAnimationFrame);
      for (const [name, omit] of Object.entries({
        all: () => false,
        noFloor: (m) => m.name === 'Forest floor',
        noWater: (m) => m.name === 'Mistfall river',
        noPlayer: (m) => m.isSkinnedMesh || m.name.includes('backpack'),
        noVegetation: (m) => m.isInstancedMesh,
        onlyPlayer: (m) => !m.isSkinnedMesh,
        overhead: () => true,
      })) {
        skip = omit;
        for (let i = 0; i < 6; i++) await frame();
        const start = performance.now();
        for (let i = 0; i < 32; i++) await frame();
        await window.report([
          name,
          Math.round(32000 / (performance.now() - start)),
          gl.info.render.triangles,
        ]);
      }
    });
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
