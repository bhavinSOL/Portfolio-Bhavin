export const profile = {
  name: 'Bhavin Parmar',
  roles: ['Developer', 'Creator', 'Technology Explorer'],
  tagline: 'Every Journey Begins With Curiosity.',
};

// Editorial slots are intentionally independent of the physical world.
// Add real credentials, an email address, project URLs and a résumé when available.
export const entries = {
  about: {
    title: 'About me',
    heading: 'A world built on curiosity',
    body: 'I’m Bhavin Parmar, a developer, creator and technology explorer. This interactive portfolio invites you to get to know me through exploration.',
    detail: 'Continue along the trail to find the next archive.',
    link: '',
    action: '',
  },
  projects: {
    title: 'Projects',
    heading: 'The Lost World',
    body: 'A browser-based third-person adventure that turns a developer portfolio into a jungle expedition. Explore connected ruins, uncover records and keep a field journal.',
    detail: 'React · TypeScript · Three.js · Rapier',
    link: '',
    action: '',
  },
  experience: {
    title: 'Experience',
    heading: 'Expedition log',
    body: 'This archive is reserved for Bhavin’s professional timeline. Experience records will appear here as they are added.',
    detail: 'Archive awaiting its first professional record.',
    link: '',
    action: '',
  },
  skills: {
    title: 'Skills',
    heading: 'Inside the expedition',
    body: 'This world brings together real-time 3D rendering, physics-based movement, responsive interfaces and procedural environment design.',
    detail: 'Three.js · React Three Fiber · TypeScript · Zustand',
    link: '',
    action: '',
  },
  resume: {
    title: 'Résumé',
    heading: 'The document archive',
    body: 'This reading room holds the expedition’s résumé record. A verified résumé will be available here when Bhavin adds the document.',
    detail: 'Document pending publication.',
    link: '',
    action: '',
  },
  contact: {
    title: 'Contact',
    heading: 'The final lookout',
    body: 'You have reached the lookout above the jungle. Bhavin’s contact details will appear here when published.',
    detail: 'Contact channel pending publication.',
    link: '',
    action: '',
  },
};
export const zones = [
  { id: 'gate', name: 'The Overgrown Gate', x: 0, z: 0, form: 'gate' },
  { id: 'workshop', name: 'Canopy Workshop', x: -23, z: -25, form: 'workshop' },
  { id: 'camp', name: 'Ember Camp', x: -44, z: -6, form: 'camp' },
  { id: 'temple', name: 'Temple of Echoes', x: -40, z: 26, form: 'temple' },
  { id: 'cave', name: 'The Hollow Archive', x: -10, z: 39, form: 'cave' },
  { id: 'lookout', name: 'Mistfall Lookout', x: 23, z: 24, form: 'lookout' },
] as const;
export type Zone = (typeof zones)[number];
export const previewAssignments: Record<Zone['id'], keyof typeof entries> = {
  gate: 'about',
  workshop: 'projects',
  camp: 'experience',
  temple: 'skills',
  cave: 'resume',
  lookout: 'contact',
};
export const spawn = { x: 0, z: 13 };
export const mainTrail = [
  spawn,
  zones[0],
  { x: -6, z: 1 },
  { x: -6, z: -6 },
  zones[1],
  zones[2],
  zones[3],
  zones[4],
  { x: 7, z: 30.5 },
  { x: 21.4, z: 30.5 },
  zones[5],
  { x: 22, z: 18.5 },
  { x: 7, z: 18.5 },
  spawn,
];
export const chest = {
  id: 'chest',
  name: 'Cartographer’s Chest',
  x: 49,
  z: 43,
  form: 'chest',
} as const;
export const treasure = {
  id: 'treasure',
  name: 'Sanctuary of the Sun',
  x: 91,
  z: -79,
  form: 'treasure',
} as const;
export const easternTrail = [
  zones[5],
  { x: 33, z: 34 },
  chest,
  { x: 76, z: 36 },
  { x: 87, z: 12 },
  { x: 66, z: -14 },
  { x: 61, z: -40 },
  { x: 84, z: -54 },
  treasure,
];
export const westLoop = [
  zones[2],
  { x: -69, z: -17 },
  { x: -92, z: -51 },
  { x: -75, z: -84 },
  { x: -36, z: -76 },
  zones[1],
];
export const southLoop = [
  zones[3],
  { x: -66, z: 51 },
  { x: -81, z: 78 },
  { x: -47, z: 96 },
  { x: -20, z: 77 },
  zones[4],
];
export const extent = 144,
  segments = 240,
  playLimit = 114;
export type Point = { x: number; z: number };
export type Landmark = Zone | typeof chest | typeof treasure;
export const sites = [...zones, chest, treasure];
export const paths = [mainTrail, easternTrail, westLoop, southLoop];
export function pathDistance(x: number, z: number) {
  let best = Infinity;
  for (const path of paths)
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      const ox = x - a.x - t * dx,
        oz = z - a.z - t * dz;
      best = Math.min(best, ox * ox + oz * oz);
    }
  return Math.sqrt(best);
}
export function objective(found: string[], map: boolean, won: boolean): Landmark | null {
  return zones.find((z) => !found.includes(z.id)) ?? (!map ? chest : !won ? treasure : null);
}
export function regionAt(x: number, z: number) {
  if (x > 50) return z < 0 ? 'Sunstone Highlands' : 'The Eastern Groves';
  if (z > 56) return 'Orchid Basin';
  if (z < -48) return 'Cloud Forest';
  if (x < -58) return 'Banyan Ridge';
  return Math.abs(x - riverX(z)) < 7 ? 'Mistfall River' : 'The Verdant Expanse';
}
export const riverX = (z: number) => 12 + Math.sin(z * 0.055) * 2.6;
export const riverLevel = -0.65;
export const riverWidth = (z: number) =>
  3.35 + 1.8 * Math.exp(-((z - 42) ** 2) / 90) + 1.2 * Math.exp(-((z - 8) ** 2) / 105);
function landscape(x: number, z: number) {
  const hills = 1.1 * Math.sin(x * 0.081) + 0.8 * Math.sin(z * 0.09) + 0.45 * Math.cos((x - z) * 0.12);
  const rugged = Math.max(0, Math.min(1, (Math.hypot(x, z) - 45) / 40));
  let ground =
    hills +
    Math.min(9, Math.max(0, x - 17) * 0.36) +
    rugged * (3.6 * Math.sin(x * 0.06) + 2.1 * Math.sin(z * 0.11) + 2.3 * Math.cos((x + z) * 0.07));
  ground += Math.max(0, Math.max(Math.abs(x), Math.abs(z)) - 110) * 0.85;
  // Level the abutments on both banks so the trail meets each bridge deck.
  for (const crossing of [18.5, 30.5]) {
    const edge = Math.max(0, Math.abs(x - riverX(crossing)) - 7) / 7;
    const bank = Math.max(0, Math.abs(z - crossing) - 2.8) / 6;
    const blend = Math.max(0, 1 - edge) * Math.max(0, 1 - bank);
    ground += (1.35 - ground) * blend;
  }
  return ground;
}
const pads = sites.map((s) => ({
  ...s,
  height: landscape(s.x, s.z),
  radius: s.form === 'temple' ? 9 : s.form === 'lookout' ? 5 : 6.7,
}));
export function elevation(x: number, z: number) {
  let ground = landscape(x, z);
  for (const pad of pads) {
    const distance = Math.hypot(x - pad.x, z - pad.z);
    const t = Math.min(1, Math.max(0, (distance - pad.radius) / 5));
    ground = pad.height + (ground - pad.height) * t * t * (3 - 2 * t);
  }
  const width = riverWidth(z),
    offset = Math.abs(x - riverX(z)),
    u = offset / width;
  if (u <= 1) return riverLevel - (1 - u * u) * (1.3 + 0.25 * Math.cos(z * 0.13));
  // Narrow the bank below the deck. Keep both landings level even after
  // interpolating the terrain triangles at the edge of each abutment.
  const landing = Math.min(1, Math.max(0, (6 - Math.min(Math.abs(z - 18.5), Math.abs(z - 30.5))) / 3));
  const ramp = 3.6 + landing * (Math.max(0.8, 5.05 - width) - 3.6);
  const bank = Math.min(1, (offset - width) / ramp);
  const shore = Math.max(0, 1 - Math.max(0, offset - width - 2) / 5);
  ground += Math.max(0, riverLevel + 0.55 - ground) * shore;
  return riverLevel + (ground - riverLevel) * bank * bank * (3 - 2 * bank);
}
// Match PlaneGeometry's exact diagonal and interpolation, including steep riverbanks.
export function groundAt(x: number, z: number) {
  const scale = segments / (extent * 2),
    gx = Math.min(segments - 0.00001, Math.max(0, (x + extent) * scale)),
    gz = Math.min(segments - 0.00001, Math.max(0, (z + extent) * scale));
  const ix = Math.floor(gx),
    iz = Math.floor(gz),
    u = gx - ix,
    v = gz - iz;
  const x0 = ix / scale - extent,
    z0 = iz / scale - extent,
    x1 = (ix + 1) / scale - extent,
    z1 = (iz + 1) / scale - extent;
  const b = elevation(x1, z0),
    c = elevation(x0, z1);
  return u + v <= 1
    ? elevation(x0, z0) * (1 - u - v) + b * u + c * v
    : elevation(x1, z1) * (u + v - 1) + b * (1 - v) + c * (1 - u);
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
