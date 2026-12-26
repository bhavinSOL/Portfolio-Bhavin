import { create } from 'zustand';
import {
  contacts,
  type Channel,
  zones,
  spawn,
  type Point,
  type Zone,
  type Landmark,
} from './config/expedition';
export type Quality = 'Low' | 'Medium' | 'High' | 'Ultra';
export type Screen =
  | 'intro'
  | 'loading'
  | 'play'
  | 'pause'
  | 'reveal'
  | 'entry'
  | 'atlas'
  | 'map'
  | 'victory'
  | 'unseal'
  | 'contact';
export type Panel = 'settings' | 'guide' | null;
type Preferences = {
  quality: Quality;
  automatic: boolean;
  audioChosen: boolean;
  sensitivity: number;
  sound: number;
  music: number;
  muted: boolean;
  lock: boolean;
  fps: boolean;
};
const key = 'lost-world-expedition-v1';
let saved: {
  prefs?: Partial<Preferences>;
  found?: string[];
  hasMap?: boolean;
  won?: boolean;
  checkpoint?: string;
} = {};
try {
  saved = JSON.parse(localStorage.getItem(key) || '{}') || {};
} catch {}
const prefs: Preferences = {
  quality: (navigator.hardwareConcurrency || 4) >= 8 ? 'High' : 'Medium',
  automatic: true,
  audioChosen: false,
  sensitivity: 1,
  sound: 65,
  music: 38,
  muted: true,
  lock: !matchMedia('(pointer: coarse)').matches,
  fps: false,
  ...saved.prefs,
};
if (!['Low', 'Medium', 'High', 'Ultra'].includes(prefs.quality)) prefs.quality = 'Medium';
const restored = Array.isArray(saved.found)
  ? zones.filter((z) => saved.found!.includes(z.id)).map((z) => z.id)
  : [];
const hasMap = restored.length === zones.length && !!saved.hasMap;
const won = hasMap && !!saved.won;
// Open synchronously during the chest gesture, before the reveal timer
// expires the browser's user activation. The victory screen also has a link.
function openReward() {
  try {
    window.open(contacts.linkedin.href, '_blank', 'noopener,noreferrer');
  } catch {
    // Some embedded browsers disable window.open entirely.
  }
}
type State = {
  contact: Channel | null;
  inspect: (channel: Channel) => void;
  hasMap: boolean;
  won: boolean;
  checkpoint: string;
  position: Point;
  target: Landmark | null;
  daylight: number;
  interact: () => void;
  finishAtlas: () => void;

  screen: Screen;
  panel: Panel;
  prefs: Preferences;
  found: string[];
  near: Zone | null;
  region: string;
  ready: boolean;
  fallback: boolean;
  session: number;
  heading: number;
  frames: number;
  set: (s: Partial<State>) => void;
  setPrefs: (s: Partial<Preferences>) => void;
  discover: (z: Zone) => void;
  restart: () => void;
};
export const useGame = create<State>((set, get) => ({
  screen: 'intro',
  contact: null,
  inspect: (contact) => {
    if (get().screen !== 'play') return;
    input.reset();
    set({ screen: 'contact', contact });
    if (document.pointerLockElement) document.exitPointerLock();
  },
  panel: null,
  prefs,
  found: restored,
  hasMap,
  won,
  checkpoint:
    [...restored, hasMap ? 'chest' : '', won ? 'treasure' : ''].find((id) => id === saved.checkpoint) ||
    '',
  position: spawn,
  target: null,
  daylight: 0,
  finishAtlas: () => {
    if (get().fallback && get().found.length === 6) {
      const final = get().hasMap,
        firstWin = final && !get().won;
      set({
        hasMap: true,
        won: final,
        screen: final ? 'victory' : 'map',
        checkpoint: final ? 'treasure' : 'chest',
      });
      save();
      if (firstWin) openReward();
    }
  },
  interact: () => {
    const s = get(),
      target = s.target;
    if (s.screen !== 'play') return;
    if (!target) {
      if (s.contact) s.inspect(s.contact);
      return;
    }
    input.reset();
    if (target.form === 'chest' || target.form === 'treasure') {
      if (s.found.length !== zones.length || (target.form === 'treasure' && !s.hasMap)) return;
      const final = target.form === 'treasure';
      set({
        hasMap: true,
        won: final || s.won,
        checkpoint: target.id,
        screen: 'unseal',
        near: null,
        target: null,
      });
      save();
      if (document.pointerLockElement) document.exitPointerLock();
      if (final && !s.won) openReward();
    } else s.discover(target);
  },
  near: null,
  region: 'Jungle Threshold',
  ready: false,
  fallback: false,
  session: 0,
  heading: 0,
  frames: 0,
  set: (s) => set(s),
  setPrefs: (s) => {
    set({
      prefs: { ...get().prefs, ...s, ...(s.muted !== undefined ? { audioChosen: true } : {}) },
    });
    save();
  },
  discover: (z) => {
    const opening = z.form === 'workshop' && !get().fallback && !get().found.includes(z.id);
    set({
      near: z,
      checkpoint: z.id,
      found: [...new Set([...get().found, z.id])],
      screen: opening ? 'reveal' : 'entry',
    });
    save();
    if (document.pointerLockElement) document.exitPointerLock();
  },
  restart: () => {
    set({
      found: [],
      hasMap: false,
      won: false,
      checkpoint: '',
      position: spawn,
      contact: null,
      target: null,
      daylight: 0,
      near: null,
      region: 'Jungle Threshold',
      ready: false,
      screen: 'loading',
      panel: null,
      session: get().session + 1,
    });
    save();
  },
}));
function save() {
  const { prefs, found, hasMap, won, checkpoint } = useGame.getState();
  try {
    localStorage.setItem(key, JSON.stringify({ prefs, found, hasMap, won, checkpoint }));
  } catch {}
}
export const input = {
  keys: new Set<string>(),
  yaw: 0,
  pitch: 0,
  jump: false,
  reset() {
    this.keys.clear();
    this.jump = false;
  },
};
export function pause() {
  const s = useGame.getState();
  if (s.screen !== 'play') return;
  s.set({ screen: 'pause' });
  input.reset();
  if (document.pointerLockElement) document.exitPointerLock();
}
export function resume() {
  const s = useGame.getState();
  s.set({ panel: null, contact: null, screen: s.fallback ? 'atlas' : 'play' });
  if (!s.fallback && s.prefs.lock) {
    const canvas = document.querySelector('canvas');
    try {
      canvas?.requestPointerLock?.()?.catch(() => {});
    } catch {}
  }
}

export function openMap() {
  const s = useGame.getState();
  if (s.screen !== 'play' && s.screen !== 'pause') return;
  input.reset();
  s.set({ screen: 'map', panel: null });
  if (document.pointerLockElement) document.exitPointerLock();
}
