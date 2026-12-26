import { useGame } from '../store';
import type { Zone } from '../config/expedition';

let ctx: AudioContext | undefined,
  master: GainNode,
  water: GainNode,
  temple: GainNode,
  noise: AudioBuffer,
  timer = 0;
let score: HTMLAudioElement | undefined;
const scoreUrl = '/expedition-score.wav';
export const hasScore = true;
function voice(
  freq: number,
  end: number,
  seconds: number,
  volume: number,
  type: OscillatorType = 'sine',
) {
  if (!ctx) return;
  const t = ctx.currentTime,
    osc = ctx.createOscillator(),
    env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + seconds);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(volume, t + 0.014);
  env.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(env).connect(master);
  osc.start();
  osc.stop(t + seconds + 0.01);
  osc.onended = () => {
    osc.disconnect();
    env.disconnect();
  };
}
function wash(hz: number, volume: number) {
  const source = ctx!.createBufferSource(),
    filter = ctx!.createBiquadFilter(),
    gain = ctx!.createGain();
  source.buffer = noise;
  source.loop = true;
  filter.type = 'lowpass';
  filter.frequency.value = hz;
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(master);
  source.start();
  return gain;
}
export function activateAudio() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    wash(480, 0.13);
    water = wash(3200, 0.02);
    temple = wash(105, 0.03);
    timer = window.setInterval(() => {
      if (!document.hidden && !useGame.getState().prefs.muted) {
        voice(1950 + Math.random() * 1300, 2900, 0.16, 0.029);
        window.setTimeout(() => voice(2600, 1900, 0.18, 0.018), 190);
      }
    }, 3900);
    if (scoreUrl) {
      score = new Audio(scoreUrl);
      score.loop = true;
    }
    useGame.subscribe(syncAudio);
    document.addEventListener('visibilitychange', syncAudio);
  }
  void ctx.resume().catch(() => {});
  syncAudio();
}
function syncAudio() {
  if (!ctx) return;
  const { prefs } = useGame.getState(),
    silent = document.hidden || prefs.muted;
  master.gain.setTargetAtTime(silent ? 0 : prefs.sound / 100, ctx.currentTime, 0.09);
  if (score) {
    score.volume = (prefs.music / 100) * 0.75;
    if (silent) score.pause();
    else if (score.paused) void score.play().catch(() => {});
  }
}
export function environmentAudio(distance: number, zone: Zone | null) {
  if (ctx) {
    water.gain.setTargetAtTime(0.025 + 0.36 / (1 + distance * 0.18), ctx.currentTime, 0.5);
    temple.gain.setTargetAtTime(zone?.form === 'temple' ? 0.36 : 0.02, ctx.currentTime, 0.5);
  }
}
export function step(surface: 'stone' | 'earth' | 'water') {
  if (!ctx || useGame.getState().prefs.muted) return;
  const src = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    gain = ctx.createGain(),
    t = ctx.currentTime;
  src.buffer = noise;
  filter.type = 'lowpass';
  filter.frequency.value = surface === 'stone' ? 680 : surface === 'water' ? 1900 : 1160;
  gain.gain.setValueAtTime(0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  src.connect(filter).connect(gain).connect(master);
  src.start(t, Math.random());
  src.stop(t + 0.18);
  src.onended = () => {
    src.disconnect();
    filter.disconnect();
    gain.disconnect();
  };
}
export function chime() {
  voice(620, 590, 0.7, 0.065);
}
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    clearInterval(timer);
    score?.pause();
    void ctx?.close();
  });
