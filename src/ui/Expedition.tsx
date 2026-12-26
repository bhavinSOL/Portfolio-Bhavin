import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  BookOpen,
  Check,
  ChevronRight,
  Compass,
  DoorOpen,
  Flag,
  Headphones,
  Keyboard,
  Map,
  MapPin,
  Trees,
  Navigation,
  Pause,
  RotateCcw,
  Settings2,
  Volume2,
  VolumeX,
  X,
  ArrowRight,
  Diamond,
  Footprints,
  ArrowUp,
  Linkedin,
  Github,
  Globe,
  Phone,
  Mail,
  ExternalLink,
} from 'lucide-react';
import { contactTrail, markerButtons } from '../config/contactTrail';
import {
  contacts,
  channels,
  type Channel,
  entries,
  previewAssignments,
  profile,
  zones,
} from '../config/expedition';
import { Mission } from './TrailMap';
import { input, pause, resume, useGame, openMap, type Quality } from '../store';
import { activateAudio, chime, hasScore } from '../game/audio';
const controls = [
  ['WASD', 'Move / swim'],
  ['Mouse', 'Look around'],
  ['Space', 'Jump'],
  ['Shift', 'Sprint'],
  ['E', 'Explore'],
  ['M', 'Map'],
  ['Esc', 'Pause'],
];
export function Rose({ size = 42 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1">
        <circle cx="32" cy="32" r="21" />
        <circle cx="32" cy="32" r="17" strokeDasharray="1 4" />
        <path d="m14 14 18 12 18-12-12 18 12 18-18-12-18 12 12-18z" />
        <path d="m32 1 5.4 25.6L63 32l-25.6 5.4L32 63l-5.4-25.6L1 32l25.6-5.4z" />
        <path
          d="M32 1v31l-5.4-5.4zM63 32H32l5.4-5.4zM32 63V32l5.4 5.4zM1 32h31l-5.4 5.4z"
          fill="currentColor"
        />
      </g>
      <circle cx="32" cy="32" r="2.7" fill="#20251a" stroke="currentColor" />
    </svg>
  );
}
export function Bearing({ live = false }: { live?: boolean }) {
  const heading = useGame((s) => s.heading),
    dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
    n = live ? Math.round(heading / 45) % 8 : 0;
  return (
    <div className="bearing" aria-label={'Compass facing ' + dirs[n]}>
      <div>
        {[-2, -1, 0, 1, 2].map((i) => (
          <span key={i} className={i === 0 ? 'north' : ''}>
            {dirs[(n + i + 8) % 8]}
          </span>
        ))}
      </div>
      <div className="ticks" />
      <i />
    </div>
  );
}
export function Header() {
  const { prefs, setPrefs, set } = useGame();
  return (
    <header>
      <div className="brand">
        <Rose />
        <div>
          <b>{profile.name}</b>
          <small>Developer portfolio</small>
        </div>
      </div>
      <Bearing />
      <nav>
        <button
          className="sound"
          aria-label={prefs.muted ? 'Enable sound' : 'Mute sound'}
          onClick={() => {
            setPrefs({ muted: !prefs.muted });
            activateAudio();
          }}
        >
          {prefs.muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          <span>Sound {prefs.muted ? 'off' : 'on'}</span>
        </button>
        <button
          className="iconbutton"
          aria-label="Open settings"
          onClick={() => set({ panel: 'settings' })}
        >
          <Settings2 size={17} />
        </button>
      </nav>
    </header>
  );
}
export function Diamonds({ count }: { count: number }) {
  return (
    <div className="diamonds" aria-hidden="true">
      {zones.map((z, i) => (
        <i key={z.id} className={i < count ? 'lit' : ''} />
      ))}
    </div>
  );
}
export function Intro({ start }: { start: () => void }) {
  const { set, found } = useGame();
  return (
    <div className="intro">
      <Header />
      <div className="pollen" aria-hidden="true">
        {Array.from({ length: 16 }, (_, i) => (
          <i
            key={i}
            style={{
              left: 13 + ((i * 37) % 84) + '%',
              top: 12 + ((i * 17) % 65) + '%',
              animationDelay: -i * 1.7 + 's',
              animationDuration: 8 + (i % 5) + 's',
            }}
          />
        ))}
      </div>
      <main className="hero">
        <div className="eyebrow">
          <span className="linegem" />A jungle expedition
        </div>
        <h1>
          <span>The Lost</span>
          <span>World</span>
        </h1>
        <div className="role">
          {profile.roles.map((v, i) => (
            <span key={v}>
              {i > 0 && <i />}
              {v}
            </span>
          ))}
        </div>
        <p className="tagline">{profile.tagline}</p>
        <div className="hero-actions">
          <button className="gold-button" onClick={start}>
            <Compass size={18} />
            Enter the world
            <ArrowRight size={17} />
          </button>
          <button className="glass-button" onClick={() => set({ panel: 'guide' })}>
            <BookOpen size={17} />
            Field guide
          </button>
        </div>
      </main>
      <button className="trailhead" onClick={start} aria-label="Start at Jungle Threshold">
        <span className="waypoint">
          <Navigation size={12} />
        </span>
        <span className="place">
          <small>Trailhead</small>Jungle Threshold
        </span>
      </button>
      <div className="expedition-footer">
        <div className="status-grid">
          <div className="readout">
            <div className="sigil">
              <Trees />
            </div>
            <div>
              <small>Biome</small>
              <strong>Tropical Rainforest</strong>
            </div>
          </div>
          <div className="readout discoveries">
            <div className="sigil">
              <Flag />
            </div>
            <div>
              <small>Discoveries</small>
              <div className="discovery-value">
                <strong>
                  {String(found.length).padStart(2, '0')} <em>/ 06</em>
                </strong>
                <Diamonds count={found.length} />
              </div>
            </div>
          </div>
          <div className="readout mode">
            <div className="sigil">
              <Footprints />
            </div>
            <div>
              <small>Exploration mode</small>
              <strong>Third Person</strong>
            </div>
          </div>
        </div>
        <footer>
          <span>
            <Headphones size={13} />
            Headphones recommended
          </span>
          <button className="edition" onClick={start}>
            Skip intro <ChevronRight size={12} />
          </button>
        </footer>
      </div>
    </div>
  );
}
function Overlay({
  title,
  kicker,
  close,
  children,
}: {
  title: string;
  kicker: string;
  close?: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  function trap(e: React.KeyboardEvent) {
    if (e.key !== 'Tab') return;
    const els = Array.from(
      ref.current!.querySelectorAll<HTMLElement>(
        'button:not(:disabled),a[href],input:not(:disabled),select,[tabindex="0"]',
      ),
    );
    if (!els.length) return;
    if (e.shiftKey && (document.activeElement === els[0] || document.activeElement === ref.current)) {
      e.preventDefault();
      els.at(-1)!.focus();
    } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
      e.preventDefault();
      els[0].focus();
    }
  }
  return (
    <div className="overlay">
      <section
        ref={ref}
        tabIndex={-1}
        onKeyDown={trap}
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {close && (
          <button className="close" aria-label="Close dialog" onClick={close}>
            <X size={19} />
          </button>
        )}
        <div className="eyebrow">
          <span className="linegem" />
          {kicker}
        </div>
        <h2>{title}</h2>
        {children}
      </section>
    </div>
  );
}
export function Guide() {
  const { set, found } = useGame(),
    [tab, select] = useState<'controls' | 'journal'>('controls');
  return (
    <Overlay title="Field guide" kicker="Expedition handbook" close={() => set({ panel: null })}>
      <div className="tabs">
        <button aria-pressed={tab === 'controls'} onClick={() => select('controls')}>
          <Keyboard size={15} />
          Controls
        </button>
        <button aria-pressed={tab === 'journal'} onClick={() => select('journal')}>
          <BookOpen size={15} />
          Journal · {found.length}/6
        </button>
      </div>
      {tab === 'controls' ? (
        <>
          <p>
            Follow the worn stone trails. Look for a golden relic at each landmark and approach it to
            uncover a portfolio record.
          </p>
          <div className="control-list">
            {controls.map(([k, v]) => (
              <div key={k}>
                <kbd>{k}</kbd>
                {v}
              </div>
            ))}
          </div>
          <p className="hint">
            Move in deep water to swim. Stop to tread water. Tap a trail icon or approach it and press E
            to see a contact link. Drag to look around when the mouse is free.
          </p>
        </>
      ) : (
        <div className="journal-list">
          {zones.map((z, i) => (
            <div key={z.id}>
              {found.includes(z.id) ? <Check size={16} /> : <Diamond size={14} />}
              <span>{found.includes(z.id) ? z.name : 'Undiscovered location'}</span>
              <small>{String(i + 1).padStart(2, '0')}</small>
            </div>
          ))}
        </div>
      )}
    </Overlay>
  );
}
export function Settings() {
  const { prefs: p, setPrefs, set, screen } = useGame();
  return (
    <Overlay title="Settings" kicker="Expedition preferences" close={() => set({ panel: null })}>
      <div className="options">
        <label>
          Graphics quality
          <select
            value={p.automatic ? 'Auto' : p.quality}
            onChange={(e) =>
              e.target.value === 'Auto'
                ? setPrefs({ automatic: true })
                : setPrefs({ quality: e.target.value as Quality, automatic: false })
            }
          >
            {['Auto', 'Low', 'Medium', 'High', 'Ultra'].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label>
          Mouse sensitivity
          <input
            aria-label="Mouse sensitivity"
            type="range"
            min=".35"
            max="2.5"
            step=".05"
            value={p.sensitivity}
            onChange={(e) => setPrefs({ sensitivity: Number(e.target.value) })}
          />
          <output>{p.sensitivity.toFixed(1)}×</output>
        </label>
        <label>
          Capture mouse
          <input
            type="checkbox"
            checked={p.lock}
            onChange={(e) => setPrefs({ lock: e.target.checked })}
          />
        </label>
        <label>
          Show frame rate
          <input
            type="checkbox"
            checked={p.fps}
            onChange={(e) => setPrefs({ fps: e.target.checked })}
          />
        </label>
        <label>
          Enable audio
          <input
            type="checkbox"
            checked={!p.muted}
            onChange={(e) => {
              setPrefs({ muted: !e.target.checked });
              activateAudio();
            }}
          />
        </label>
        <label>
          Environmental sound
          <input
            aria-label="Environmental sound"
            type="range"
            min="0"
            max="100"
            value={p.sound}
            onChange={(e) => {
              setPrefs({ sound: +e.target.value, muted: false });
              activateAudio();
            }}
          />
          <output>{p.sound}%</output>
        </label>
        {hasScore && (
          <label>
            Music
            <input
              aria-label="Music volume"
              type="range"
              min="0"
              max="100"
              value={p.music}
              onChange={(e) => {
                setPrefs({ music: +e.target.value, muted: false });
                activateAudio();
              }}
            />
            <output>{p.music}%</output>
          </label>
        )}
        {(screen === 'intro' || screen === 'pause') && (
          <button
            className="menu-row"
            onClick={() => set({ panel: null, fallback: true, ready: true, screen: 'atlas' })}
          >
            <Map size={17} />
            Open lightweight trail map
            <ChevronRight size={15} />
          </button>
        )}
      </div>
    </Overlay>
  );
}
export function PauseMenu() {
  const { set, restart } = useGame(),
    [confirm, ask] = useState(false);
  return (
    <Overlay
      title={confirm ? 'Restart expedition?' : 'Expedition paused'}
      kicker="The Lost World"
      close={resume}
    >
      {confirm ? (
        <>
          <p>Your six discovery records will be cleared and you’ll return to the jungle threshold.</p>
          <button className="gold-button" onClick={restart}>
            Restart expedition
            <RotateCcw size={16} />
          </button>
          <button className="menu-row" onClick={() => ask(false)}>
            Keep exploring
          </button>
        </>
      ) : (
        <div className="stack">
          <button className="gold-button" onClick={resume}>
            <Navigation size={17} />
            Resume exploration
          </button>
          <button className="menu-row" onClick={openMap}>
            <Map />
            Expedition map
          </button>
          <button className="menu-row" onClick={() => set({ panel: 'guide' })}>
            <BookOpen />
            Field guide
          </button>
          <button className="menu-row" onClick={() => set({ panel: 'settings' })}>
            <Settings2 />
            Settings
          </button>
          <button className="menu-row" onClick={() => ask(true)}>
            <RotateCcw />
            Restart exploration
          </button>
          <button
            className="menu-row"
            onClick={() => set({ screen: 'intro', ready: false, fallback: false })}
          >
            <DoorOpen />
            Return to title
          </button>
        </div>
      )}
    </Overlay>
  );
}
const symbols = { linkedin: Linkedin, github: Github, portfolio: Globe, phone: Phone, email: Mail };
function ContactLink({ channel }: { channel: Channel }) {
  const item = contacts[channel],
    Icon = symbols[channel];
  return (
    <a href={item.href} target="_blank" rel="noopener noreferrer" className="menu-row contact-link">
      <Icon />
      <span>
        {item.action}
        <small>{item.value}</small>
      </span>
      <ExternalLink />
    </a>
  );
}
export function ContactCard() {
  const channel = useGame((s) => s.contact);
  if (!channel) return null;
  const item = contacts[channel];
  return (
    <Overlay title={item.label} kicker={profile.name} close={resume}>
      <ContactLink channel={channel} />
      <p className="hint">
        {item.href.startsWith('https:')
          ? 'Opens in a new tab.'
          : 'Opens your device’s ' + (channel === 'phone' ? 'phone' : 'email') + ' app.'}
      </p>
      <button className="gold-button" onClick={resume}>
        Continue exploring <ArrowRight size={15} />
      </button>
    </Overlay>
  );
}
function ContactMarkers() {
  const inspect = useGame((s) => s.inspect);
  return contactTrail.map(({ channel }, i) => {
    const Icon = symbols[channel];
    return (
      <button
        key={i}
        className="contact-marker"
        aria-label={'Show ' + contacts[channel].label + ' details'}
        ref={(node) => {
          if (node) markerButtons.set(i, node);
          else markerButtons.delete(i);
        }}
        onClick={() => inspect(channel)}
      >
        <Icon size={20} strokeWidth={2} />
      </button>
    );
  });
}
export function Entry() {
  const { near, found } = useGame();
  if (!near) return null;
  const record = entries[previewAssignments[near.id]];
  return (
    <Overlay title={record.heading} kicker={record.title + ' archive'} close={resume}>
      <div className="record-location">
        <MapPin size={15} />
        {near.name}
      </div>
      <p>{record.body}</p>
      <p className="record-detail">{record.detail}</p>
      {record.link && (
        <a
          href={record.link}
          target="_blank"
          rel="noopener noreferrer"
          className="menu-row contact-link"
        >
          <ExternalLink />
          {record.action}
        </a>
      )}
      {previewAssignments[near.id] === 'contact' &&
        channels.map((channel) => <ContactLink key={channel} channel={channel} />)}
      <div className="record-progress">
        <Diamonds count={found.length} />
        {found.length} of 6 discovered
      </div>
      <button className="gold-button" onClick={resume}>
        Continue exploring
        <ArrowRight size={15} />
      </button>
    </Overlay>
  );
}
export function Hud() {
  const { target, contact, region, found, prefs, frames, interact } = useGame(),
    [showHelp, help] = useState(true);
  useEffect(() => {
    const id = setTimeout(() => help(false), 14000);
    return () => clearTimeout(id);
  }, []);
  const touchKey = (code: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      input.keys.add(code);
    },
    onPointerUp: () => input.keys.delete(code),
    onPointerCancel: () => input.keys.delete(code),
  });
  return (
    <div className="hud">
      <div className="hud-top">
        <span>
          <MapPin size={16} />
          {region}
        </span>
        <Bearing live />
        <button className="iconbutton" aria-label="Pause expedition" onClick={pause}>
          <Pause size={17} />
        </button>
      </div>
      <ContactMarkers />
      <Mission />
      {!target && contact && (
        <button className="interact contact-prompt" onClick={interact}>
          <small>
            {contacts[contact].label} · {profile.name}
          </small>
          <span>
            <kbd>E</kbd> View contact
          </span>
        </button>
      )}
      {target && (
        <button
          className="interact"
          onClick={() => {
            chime();
            interact();
          }}
        >
          <small>{target.name}</small>
          <span>
            Press <kbd>E</kbd> to{' '}
            {target.form === 'chest' || target.form === 'treasure' ? 'Open' : 'Explore'}
          </span>
          {target.form === 'treasure' && <small>Opens LinkedIn in a new tab</small>}
        </button>
      )}
      <div className="hud-bottom">
        <span>
          <Flag size={15} />
          {found.length} / 6 discovered{prefs.fps ? ' · ' + frames + ' FPS' : ''}
        </span>
        <button onClick={() => help(!showHelp)}>
          <Keyboard size={16} /> Controls
        </button>
      </div>
      {showHelp && (
        <div className="quick-guide">
          {controls.map(([k, v]) => (
            <span key={k}>
              <kbd>{k}</kbd>
              {v}
            </span>
          ))}
        </div>
      )}
      <div className="touch-pad">
        {[
          ['W', '↑'],
          ['A', '←'],
          ['S', '↓'],
          ['D', '→'],
        ].map(([k, v]) => (
          <button key={k} aria-label={'Move ' + k} {...touchKey('Key' + k)}>
            {v}
          </button>
        ))}
        <button
          aria-label="Jump"
          onPointerDown={() => {
            input.jump = true;
          }}
        >
          <ArrowUp size={14} />
        </button>
      </div>
    </div>
  );
}
export function Atlas() {
  const { found, discover, set, near, hasMap, won } = useGame(),
    [at, go] = useState(
      Math.max(
        0,
        zones.findIndex((z) => z.id === near?.id),
      ),
    ),
    z = zones[at];
  return (
    <Overlay title={z.name} kicker="Lightweight trail map">
      <div className="map-strip">
        {zones.map((p, i) => (
          <span key={p.id} className={at === i ? 'current' : found.includes(p.id) ? 'visited' : ''}>
            <Diamond size={16} />
          </span>
        ))}
      </div>
      <p>
        {
          [
            'Stone steps lead beneath a moss-covered arch. A golden relic rests on the plinth.',
            'Tools lie beneath a weathered canopy. A carved door guards the workshop archive.',
            'A canvas shelter overlooks an old expedition camp. A record waits beside the trail.',
            'Stone columns frame a quiet shrine. A relic glimmers in the shade.',
            'A reading room is tucked into the hollow beneath the rocks.',
            'The river falls away below a timber platform. A final record overlooks the canopy.',
          ][at]
        }
      </p>
      <button
        className="gold-button"
        onClick={() => {
          chime();
          discover(z);
        }}
      >
        <Compass size={16} />
        Explore relic
      </button>
      {found.length === 6 && (
        <button
          className="menu-row"
          onClick={() => {
            useGame.getState().finishAtlas();
          }}
        >
          <Map />
          {won
            ? 'View the sunstone'
            : hasMap
              ? 'Follow the map to the sanctuary · Opens LinkedIn ↗'
              : 'Open the cartographer’s chest'}
        </button>
      )}
      <div className="trail-buttons">
        <button disabled={at === 0} onClick={() => go(at - 1)}>
          ← Previous trail
        </button>
        <button disabled={at === 5} onClick={() => go(at + 1)}>
          Next trail →
        </button>
      </div>
      <button className="menu-row" onClick={() => set({ screen: 'pause' })}>
        <Pause size={16} />
        Pause expedition
      </button>
    </Overlay>
  );
}
export function Loading() {
  return (
    <div className="loading">
      <Rose size={62} />
      <h2>Entering the jungle</h2>
      <div className="loadline" />
      <small>Preparing terrain and expedition routes</small>
    </div>
  );
}
