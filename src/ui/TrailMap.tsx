import { Flag, Map as MapIcon, Navigation, Compass, X, Sun, Moon } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useGame, openMap, resume } from '../store';
import {
  chest,
  contacts,
  treasure,
  zones,
  riverX,
  riverWidth,
  easternTrail,
  mainTrail,
  westLoop,
  southLoop,
  objective,
  spawn,
  type Point,
} from '../config/expedition';
const coords = (points: Point[]) => points.map((p) => p.x + ',' + p.z).join(' ');
const water = Array.from({ length: 81 }, (_, i) => i * 3 - 120);
const bank = (side: number) => water.map((z) => ({ x: riverX(z) + side * riverWidth(z), z }));
const river = coords([...bank(1), ...bank(-1).reverse()]);
export function Mission() {
  const { found, hasMap, won, position, heading, daylight } = useGame();
  const goal = objective(found, hasMap, won);
  const bearing = goal
    ? (Math.atan2(goal.x - position.x, position.z - goal.z) * 180) / Math.PI - heading
    : 0;
  const distance = goal ? Math.round(Math.hypot(goal.x - position.x, goal.z - position.z)) : 0;
  return (
    <button onClick={openMap} className="mission" aria-label="Open expedition map">
      <span className="mission-icon">
        <MapIcon size={18} />
        <kbd>M</kbd>
      </span>
      <span>
        <small>
          {daylight < 900 ? <Sun size={12} /> : <Moon size={12} />}
          {won
            ? 'Expedition complete'
            : hasMap
              ? 'Treasure trail'
              : found.length === 6
                ? 'Chest unlocked'
                : 'Next checkpoint'}
        </small>
        <strong>{goal?.name ?? 'Heart of the Sun'}</strong>
      </span>
      {goal && (
        <span className="distance">
          <Navigation size={16} style={{ transform: 'rotate(' + (bearing - 45) + 'deg)' }} />
          {distance} m
        </span>
      )}
    </button>
  );
}
export function TrailMap() {
  const { found, hasMap, won, position, heading, checkpoint, screen, fallback } = useGame();
  const goal = objective(found, hasMap, won),
    victory = screen === 'victory';
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [screen]);
  const title = victory ? 'The Heart of the Sun' : hasMap ? 'The cartographer’s map' : 'Expedition map';
  const instructions = victory
    ? 'You found the sunstone and all six archives. Thanks for exploring my work.'
    : won
      ? 'All six archives, the map and the sunstone are in your journal. You can keep exploring the valley.'
      : hasMap
        ? 'The scroll shows a path northeast through the highlands. Follow the gold waystones to the sanctuary and open the last chest.'
        : found.length < 6
          ? 'Read all six archives to unlock the cartographer’s chest. Follow the marked trail to the next checkpoint.'
          : 'The six seals are complete. Open the chest beyond Mistfall Lookout to recover the hidden map.';
  const markers = [...zones, ...(found.length === 6 ? [chest] : []), ...(hasMap ? [treasure] : [])];
  const visited = (id: string) =>
    found.includes(id) || (id === 'chest' && hasMap) || (id === 'treasure' && won);
  return (
    <div className="overlay">
      <section className="quest-panel" role="dialog" aria-modal="true" aria-label={title}>
        <button className="close" onClick={resume} aria-label="Close map">
          <X size={18} />
        </button>
        <div className="quest-copy">
          <div className="eyebrow">
            <Compass size={16} />
            The Lost World
          </div>
          <h2>{title}</h2>
          <p>
            {instructions}{' '}
            {won && (
              <a
                className="reward-link"
                target="_blank"
                rel="noopener noreferrer"
                href={contacts.linkedin.href}
              >
                Connect on LinkedIn ↗
              </a>
            )}
          </p>
          <div className="map-index">
            {markers.map((z, i) => (
              <div key={z.id} className={visited(z.id) ? 'done' : goal === z ? 'current' : ''}>
                <b>{visited(z.id) ? '✓' : i + 1}</b>
                {z.name}
                {checkpoint === z.id && <Flag size={12} />}
              </div>
            ))}
          </div>
          <button ref={ref} className="gold-button" onClick={resume}>
            {victory ? 'Keep exploring' : fallback ? 'Return to trail' : 'Resume exploration'}
          </button>
        </div>
        <div className="cartography">
          <svg
            viewBox="-123 -123 246 246"
            role="img"
            aria-label="Your location, north, river crossings and expedition checkpoints"
          >
            <defs>
              <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M24 0H0V24" fill="none" stroke="#9ebd9c" opacity=".15" strokeWidth=".48" />
              </pattern>
            </defs>
            <rect x="-123" y="-123" width="246" height="246" fill="url(#grid)" />
            {Array.from({ length: 14 }, (_, i) => (
              <path
                key={i}
                d={'M-124 ' + (-126 + i * 18) + ' q 25 21 58 3 t 55 1 t 51 0 t 58 -5 t 34 8'}
                fill="none"
                stroke="#89a494"
                opacity=".15"
                strokeWidth=".62"
              />
            ))}
            <polygon points={river} fill="#346f71" stroke="#74a49b" strokeWidth=".55" />
            {[westLoop, southLoop, mainTrail].map((points, i) => (
              <polyline
                key={i}
                points={coords(points)}
                stroke={i === 2 ? '#c7b481' : '#748970'}
                strokeWidth={i === 2 ? 1.45 : 0.84}
                strokeDasharray={i === 2 ? 'none' : '2 2'}
                fill="none"
              />
            ))}
            {found.length === 6 && (
              <polyline
                points={coords(easternTrail.slice(0, hasMap ? undefined : 3))}
                stroke="#ffcd76"
                strokeWidth="1.6"
                strokeDasharray="2 1.6"
                fill="none"
              />
            )}
            <g fill="#c2ccb4" fontSize="4" letterSpacing=".65" textAnchor="middle">
              <text x="-74" y="-66">
                CLOUD FOREST
              </text>
              <text x="-52" y="68">
                ORCHID BASIN
              </text>
              <text x="68" y="-6">
                SUNSTONE HIGHLANDS
              </text>
              <text x="-12" y="21">
                START
              </text>
              <text x="101" y="-103">
                N
              </text>
              <path d="M101 -100l-2.5 9 2.5-2 2.5 2z" />
            </g>
            {hasMap &&
              easternTrail
                .slice(3, -1)
                .map((p, i) => <circle key={i} cx={p.x} cy={p.z} r="1.5" fill="#ffcf76" />)}
            <circle cx={spawn.x} cy={spawn.z} r="1.6" fill="#f0e2ad" />
            {markers.map((z, i) => (
              <g key={z.id} transform={'translate(' + z.x + ' ' + z.z + ')'}>
                <title>{z.name}</title>
                {goal === z && <circle r="7" stroke="#ffcd73" strokeWidth=".75" fill="none" />}
                <circle
                  r="4.7"
                  fill={visited(z.id) ? '#96bf98' : goal === z ? '#f1ca80' : '#273e33'}
                  stroke="#dec698"
                  strokeWidth=".55"
                />
                <text
                  fill={visited(z.id) || goal === z ? '#16251f' : '#e2d4aa'}
                  fontSize="6"
                  fontWeight="600"
                  y="2"
                  textAnchor="middle"
                >
                  {i === 7 ? '×' : i + 1}
                </text>
              </g>
            ))}
            {!fallback && (
              <g transform={'translate(' + position.x + ' ' + position.z + ') rotate(' + heading + ')'}>
                <circle r="5.5" fill="#6ce8ec" opacity=".21" />
                <path
                  d="M0 -4.7L3.3 3 0 1.9-3.3 3z"
                  fill="#6df5ff"
                  stroke="#061f22"
                  strokeWidth=".55"
                />
              </g>
            )}
          </svg>
          <div className="legend">
            {!fallback && <span>◆ You</span>}
            <span>◉ Next</span>
            <span>● Visited</span>
          </div>
        </div>
      </section>
    </div>
  );
}
