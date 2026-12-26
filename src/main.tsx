import { lazy, Suspense, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import gsap from 'gsap';
import '@fontsource/cinzel/latin-500.css';
import '@fontsource/cinzel/latin-600.css';
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import { TrailMap } from './ui/TrailMap';
import { useGame, resume, pause, openMap } from './store';
import { activateAudio } from './game/audio';
import {
  Atlas,
  ContactCard,
  Entry,
  Guide,
  Hud,
  Intro,
  Loading,
  PauseMenu,
  Settings,
} from './ui/Expedition';
import './style.css';
import { warmForest } from './game/assets';
const loadWorld = () => import('./game/World');
const World = lazy(loadWorld);
function App() {
  const screen = useGame((s) => s.screen),
    panel = useGame((s) => s.panel),
    fallback = useGame((s) => s.fallback),
    set = useGame((s) => s.set),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (screen !== 'intro') return;
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (connection?.saveData) return;
    const timer = window.setTimeout(() => {
      warmForest();
      void loadWorld().catch(() => {});
    }, 1100);
    return () => clearTimeout(timer);
  }, [screen]);
  useEffect(() => {
    if (screen !== 'intro' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.fromTo('.intro', { opacity: 0 }, { opacity: 1, duration: 0.85 });
      gsap.fromTo('.scenery', { scale: 1.046 }, { scale: 1, duration: 6, ease: 'power2.out' });
    }, root);
    return () => ctx.revert();
  }, [screen]);
  function start() {
    warmForest();
    const s = useGame.getState();
    try {
      if (!s.prefs.audioChosen) s.setPrefs({ muted: false });
      activateAudio();
    } catch {}
    let supported = false;
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      supported = Boolean(gl);
      if (gl && s.prefs.automatic) {
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
        const limited = /swiftshader|llvmpipe|software|basic render/i.test(gpu);
        s.setPrefs({
          quality: limited
            ? 'Low'
            : matchMedia('(pointer: coarse)').matches || (navigator.hardwareConcurrency || 4) < 8
              ? 'Medium'
              : 'High',
        });
      }
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {}
    s.set({
      screen: supported ? 'loading' : 'atlas',
      fallback: !supported,
      ready: false,
      panel: null,
    });
    if (supported && s.prefs.lock) {
      try {
        root.current?.requestPointerLock?.()?.catch(() => {});
      } catch {}
    }
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.repeat) return;
      const s = useGame.getState();
      if ((e.key === 'Escape' || e.code === 'KeyM') && (s.screen === 'map' || s.screen === 'victory')) {
        resume();
        return;
      }
      if (e.code === 'KeyM' && s.screen === 'play') {
        openMap();
        return;
      }
      if (e.key === 'Escape') {
        if (s.panel) {
          s.set({ panel: null });
          return;
        }
        if (s.screen === 'play') {
          pause();
          return;
        }
        if (s.screen === 'entry' || s.screen === 'contact' || s.screen === 'pause') {
          resume();
          return;
        }
        if (s.screen === 'atlas') s.set({ screen: 'pause' });
      }
      if (
        e.key === 'Enter' &&
        s.screen === 'intro' &&
        !s.panel &&
        (document.activeElement === document.body || document.activeElement === root.current)
      )
        start();
    }
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  }, []);
  useEffect(() => {
    if (screen === 'loading' && fallback) set({ screen: 'atlas', ready: true });
  }, [screen, fallback, set]);
  useEffect(() => {
    if (screen !== 'reveal') return;
    const timer = setTimeout(() => set({ screen: 'entry' }), 1250);
    return () => clearTimeout(timer);
  }, [screen, set]);
  useEffect(() => {
    if (screen !== 'unseal') return;
    const id = setTimeout(() => set({ screen: useGame.getState().won ? 'victory' : 'map' }), 1050);
    return () => clearTimeout(id);
  }, [screen, set]);
  const game = screen !== 'intro' && !fallback;
  return (
    <div ref={root} className="app">
      <div className="scenery" />
      <div className="shade" />
      {game && (
        <div className="gamecanvas">
          <Suspense fallback={null}>
            <World />
          </Suspense>
        </div>
      )}
      {screen === 'intro' && <Intro start={start} />}
      {screen === 'loading' && <Loading />}
      {screen === 'play' && <Hud />}
      {screen === 'pause' && !panel && <PauseMenu />}
      {screen === 'entry' && <Entry />}
      {screen === 'contact' && <ContactCard />}
      {(screen === 'map' || screen === 'victory') && <TrailMap />}
      {fallback && screen !== 'intro' && (
        <div hidden={screen !== 'atlas'}>{screen === 'atlas' && <Atlas />}</div>
      )}
      {panel === 'settings' && <Settings />}
      {panel === 'guide' && <Guide />}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
