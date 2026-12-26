export const profile = {
  name: 'Bhavin Parmar',
  roles: ['IT Engineer', 'Full Stack Developer', 'AI & Automation'],
  tagline: 'Every Journey Begins With Curiosity.',
};

export const contacts = {
  linkedin: {
    label: 'LinkedIn',
    value: 'Bhavin Parmar',
    href: 'https://www.linkedin.com/in/bhavin-parmar-2b7a362b0',
    action: 'Open LinkedIn',
  },
  github: {
    label: 'GitHub',
    value: '@bhavinbvn',
    href: 'https://github.com/bhavinbvn',
    action: 'Open GitHub',
  },
  portfolio: {
    label: 'Portfolio',
    value: 'bhavinportfolio-virid.vercel.app',
    href: 'https://bhavinportfolio-virid.vercel.app/',
    action: 'Visit portfolio',
  },
  email: {
    label: 'Email',
    value: 'djbhavinparmar123@gmail.com',
    href: 'mailto:djbhavinparmar123@gmail.com',
    action: 'Write an email',
  },
  phone: { label: 'Phone', value: '+91 9313323656', href: 'tel:+919313323656', action: 'Call Bhavin' },
};
export type Channel = keyof typeof contacts;
export const channels = Object.keys(contacts) as Channel[];

export const entries = {
  about: {
    title: 'About me',
    heading: 'A world built on curiosity',
    body: 'I’m Bhavin Parmar, an IT engineer and full stack developer based in Vadodara, Gujarat. I help teams keep their systems running and build software that automates everyday work.',
    detail: 'I won Vadodara Hackathon 4.0 in 2023 and was runner-up at Ideathon in 2024.',
    link: contacts.portfolio.href,
    action: 'Visit my portfolio',
  },
  projects: {
    title: 'Projects',
    heading: 'Selected projects',
    body: 'I built TShare for remote desktop access and screen sharing. My Skill Swap Platform uses React and Node.js to match people who want to exchange skills and manage their requests.',
    detail:
      'Agami AI helps factories plan for unexpected absences. My crop monitoring system uses ESP8266 sensors, detects plant diseases and recommends fertilizers.',
    link: contacts.github.href,
    action: 'Explore my GitHub',
  },
  experience: {
    title: 'Experience',
    heading: 'My work in IT and AI',
    body: 'At Banco Products (India) Ltd., I work as an IT Engineer on Microsoft 365, SharePoint, networking and Veeam backup and recovery. As CTO of Triobyte Technology, I lead software development.',
    detail:
      'During my AI Developer internship at Tata Motors, I used machine learning to forecast attendance and help teams plan staffing.',
    link: contacts.linkedin.href,
    action: 'View LinkedIn profile',
  },
  skills: {
    title: 'Skills',
    heading: 'My toolkit',
    body: 'I build web apps with JavaScript, React, Node.js, Express and Flask. I use Python for machine learning and predictive analytics, and work with SQL, MongoDB, Firebase and Supabase.',
    detail:
      'For automation, I use Power Apps, Power Automate, n8n and AI agents. I also work with Java, C, REST APIs, Git and Figma.',
    link: '',
    action: '',
  },
  resume: {
    title: 'Résumé',
    heading: 'Education and résumé',
    body: 'B.Tech in Information Technology at Parul University in Vadodara, Gujarat, from 2022 to 2026.',
    detail:
      'In 2022 I earned a certification in Developing Native Applications for Mobile Operating Systems.',
    link: '/Bhavin_Parmar.pdf',
    action: 'Open résumé (PDF)',
  },
  contact: {
    title: 'Contact',
    heading: 'Get in touch',
    body: 'Have a project in mind or a question about my work? Here’s how to reach me.',
    detail: 'Vadodara, Gujarat, India',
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
// The terrain never deforms. Sample each grid vertex once for movement,
// foliage anchors, wildlife and the follow camera.
const heightGrid = new Float32Array((segments + 1) ** 2);
const gridStride = segments + 1;
for (let row = 0; row <= segments; row++)
  for (let col = 0; col <= segments; col++) {
    heightGrid[row * gridStride + col] = elevation(
      ((col / segments) * 2 - 1) * extent,
      ((row / segments) * 2 - 1) * extent,
    );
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
  const start = iz * gridStride + ix;
  const b = heightGrid[start + 1],
    c = heightGrid[start + gridStride];
  return u + v <= 1
    ? heightGrid[start] * (1 - u - v) + b * u + c * v
    : heightGrid[start + gridStride + 1] * (u + v - 1) + b * (1 - v) + c * (1 - u);
}
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
