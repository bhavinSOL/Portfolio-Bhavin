import { channels, groundAt, random, type Channel } from './expedition';

// Choose only dry, open stretches between landmarks. Each loop of five
// markers carries every contact method once. Keep placements stable on resume.
function scatter() {
  const rng = random(Math.floor(Math.random() * 0xffffffff));
  const points = [
    [1.35, 7.4],
    [-13, -14],
    [-34, -15],
    [-42, 9],
    [-26, 32],
    [1, 33.5],
    [36, 35],
    [65, 39],
    [80, 19],
    [67, -11],
    [63, -42],
    [88, -63],
    [-73, -23],
    [-58, 43],
    [-40, 91],
  ];
  let bag: Channel[] = [];
  return points.map(([x, z]) => {
    if (!bag.length) bag = [...channels];
    const channel = bag.splice(Math.floor(rng() * bag.length), 1)[0];
    x += (rng() - 0.5) * 0.64;
    z += (rng() - 0.5) * 0.64;
    return { channel, x, z, y: groundAt(x, z) + 1.36 };
  });
}
export const contactTrail = scatter();
export const markerButtons = new Map<number, HTMLButtonElement>();
export function contactAt(x: number, z: number) {
  return contactTrail.find((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 2.65 ** 2)?.channel ?? null;
}
