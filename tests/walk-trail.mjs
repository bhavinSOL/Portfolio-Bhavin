// Read the explorer position for steering. All travel still uses the player's normal
// walking input, Rapier collisions and the proximity-gated interaction action.
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
export async function walkRemainingTrail(page) {
  const route = [
    {
      name: 'Canopy Workshop',
      points: [
        [-6, 1],
        [-6, -6],
        [-23, -22.6],
      ],
    },
    {
      name: 'Ember Camp',
      points: [
        [-28, -20],
        [-42.4, -7.5],
      ],
    },
    {
      name: 'Temple of Echoes',
      points: [
        [-43, 1],
        [-40, 14],
        [-40, 23.7],
      ],
    },
    {
      name: 'The Hollow Archive',
      points: [
        [-35, 28],
        [-13, 38],
      ],
    },
    {
      name: 'Mistfall Lookout',
      points: [
        [-6, 38],
        [7, 30.5],
        [21.4, 30.5],
        [23, 26.4],
      ],
    },
  ];
  route.push(
    {
      name: 'Cartographer’s Chest',
      points: [
        [33, 34],
        [47.2, 42.5],
      ],
    },
    {
      name: 'Sanctuary of the Sun',
      points: [
        [49, 46],
        [56, 43],
        [76, 36],
        [87, 12],
        [66, -14],
        [61, -40],
        [84, -54],
        [91, -76.8],
      ],
    },
  );
  for (const [index, stop] of route.entries()) {
    await page.keyboard.down('Shift');
    await page.keyboard.down('w');
    try {
      await page.evaluate(async (points) => {
        const resources = performance.getEntriesByType('resource');
        const url = (part) => resources.find((r) => r.name.includes(part))?.name;
        const { input } = await import(url('/src/store.ts'));
        const { _roots } = await import(url('/@react-three_fiber.js'));
        const camera = [..._roots.values()][0].store
          .getState()
          .scene.getObjectByName('Expedition leader');
        for (const [x, z] of points) {
          const start = performance.now();
          while (Math.hypot(camera.position.x - x, camera.position.z - z) > 0.63) {
            input.yaw = Math.atan2(camera.position.x - x, camera.position.z - z);
            if (performance.now() - start > 45000)
              throw Error(
                'Trail obstruction near ' +
                  camera.position
                    .toArray()
                    .map((n) => n.toFixed(2))
                    .join(', ') +
                  ' on approach to ' +
                  [x, z],
              );
            await new Promise((resolve) => setTimeout(resolve, 25));
          }
        }
      }, stop.points);
    } finally {
      await page.keyboard.up('w');
      await page.keyboard.up('Shift');
    }
    await page.locator('.interact').getByText(stop.name).waitFor();
    await page.keyboard.press('e');
    if (index < 5) {
      await page.getByText(index + 2 + ' of 6 discovered').waitFor();
      await page.getByRole('button', { name: 'Continue exploring' }).click();
    } else {
      await page
        .getByRole('heading', { name: index === 5 ? 'The cartographer’s map' : 'The Heart of the Sun' })
        .waitFor();
      const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem('lost-world-expedition-v1')),
      );
      assert.equal(saved.hasMap, true);
      assert.equal(saved.won, index === 6);
      await page.screenshot({ path: join(tmpdir(), index === 5 ? 'lw-scroll.png' : 'lw-victory.png') });
      await page
        .getByRole('button', { name: index === 5 ? 'Resume exploration' : 'Keep exploring' })
        .click();
    }
    console.log('Reached ' + stop.name + ' on foot.');
  }
}
