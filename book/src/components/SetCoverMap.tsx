import React, { useState } from 'react';
import { NODE_STYLES } from './graphStyles';

// A small set covering instance: cities (M) on a 3×2 grid and candidate towers
// (N) drawn as the regions of cities they serve. SetCoverMap is the interactive
// figure and SetCoverStatic is its print version. Chapter 3 writes out the
// integer program for this same instance, so keep the two in sync.

const CITIES = [
  { id: 1, x: 100, y: 100 },
  { id: 2, x: 220, y: 100 },
  { id: 3, x: 340, y: 100 },
  { id: 4, x: 100, y: 220 },
  { id: 5, x: 220, y: 220 },
  { id: 6, x: 340, y: 220 },
];

// Regions are rounded rectangles; differing paddings keep outlines from coinciding.
const TOWERS = [
  { id: 'A', cities: [1, 4], cost: 3, color: '#db2777', box: { x: 74,  y: 74,  w: 52,  h: 172, r: 26 }, icon: { x: 100, y: 148 }, label: { x: 100, y: 182 } },
  { id: 'B', cities: [2, 3], cost: 3, color: '#d97706', box: { x: 190, y: 70,  w: 180, h: 60,  r: 30 }, icon: { x: 280, y: 100 }, label: { x: 280, y: 56 } },
  { id: 'C', cities: [5, 6], cost: 3, color: '#9333ea', box: { x: 190, y: 190, w: 180, h: 60,  r: 30 }, icon: { x: 280, y: 220 }, label: { x: 280, y: 266 } },
  { id: 'D', cities: [1, 2, 4, 5], cost: 5, color: '#0891b2', box: { x: 56,  y: 56,  w: 208, h: 208, r: 44 }, icon: { x: 160, y: 160 }, label: { x: 160, y: 42 } },
  { id: 'E', cities: [3, 6], cost: 3, color: '#2563eb', box: { x: 318, y: 78,  w: 44,  h: 164, r: 22 }, icon: { x: 340, y: 160 }, label: { x: 394, y: 160 } },
];

const OPTIMAL = ['D', 'E'];
const OPTIMAL_COST = 8;

const CHOSEN_COLOR = NODE_STYLES.optimal.stroke;

// SVG paints in order, and the topmost shape gets the click. D goes first so it
// doesn't hide the regions inside it.
const DRAW_ORDER = [...TOWERS].sort((a, b) => b.box.w * b.box.h - a.box.w * a.box.h);

// A lattice mast with signal arcs, centered on (x, y).
function TowerIcon({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g
      transform={`translate(${x} ${y})`}
      fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* legs and bracing */}
      <path d="M -8 16 L 0 -8 L 8 16 M -5.5 8.5 L 5.5 8.5 M -3 1 L 3 1 M -5.5 8.5 L 3 1 M 5.5 8.5 L -3 1" />
      {/* antenna */}
      <circle cx={0} cy={-9} r={2.2} fill={color} />
      {/* signal */}
      <path d="M -4.5 -13.5 Q -7.5 -9 -4.5 -4.5 M 4.5 -13.5 Q 7.5 -9 4.5 -4.5" />
      <path d="M -8.5 -16.5 Q -13.5 -9 -8.5 -1.5 M 8.5 -16.5 Q 13.5 -9 8.5 -1.5" />
    </g>
  );
}

function Cities({ styleFor }: { styleFor?: (city: number) => typeof NODE_STYLES.plain }) {
  return (
    <>
      {CITIES.map(({ id, x, y }) => {
        const { fill, stroke, text, sw } = styleFor?.(id) ?? NODE_STYLES.plain;
        return (
          <g key={id} style={{ pointerEvents: 'none', userSelect: 'none' }}>
            <circle cx={x} cy={y} r={15} fill={fill} stroke={stroke} strokeWidth={sw} />
            <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={15} fill={text}>
              {id}
            </text>
          </g>
        );
      })}
    </>
  );
}

const VIEW_BOX = '30 20 400 270';
const SVG_STYLE: React.CSSProperties = { display: 'block', width: '100%', height: 'auto', color: 'var(--text)' };

function Panel({ title, chosen }: { title: string; chosen?: string[] }) {
  return (
    <div style={{ flex: '1 1 260px', maxWidth: 420, textAlign: 'center' }}>
      <svg viewBox={VIEW_BOX} role="img" aria-label={title} style={SVG_STYLE}>
        {TOWERS.map(({ id, cost, color, box, icon, label }) => {
          const isChosen = chosen?.includes(id) ?? false;
          const isDimmed = chosen !== undefined && !isChosen;
          const stroke = chosen === undefined ? color : isChosen ? CHOSEN_COLOR : 'currentColor';
          return (
            <g key={id} opacity={isDimmed ? 0.3 : 1}>
              <rect
                x={box.x} y={box.y} width={box.w} height={box.h} rx={box.r}
                fill={isDimmed ? 'none' : stroke}
                fillOpacity={isChosen ? 0.15 : 0.07}
                stroke={stroke}
                strokeWidth={isChosen ? 3 : 2}
                strokeDasharray={isDimmed ? '6 5' : undefined}
              />
              <TowerIcon x={icon.x} y={icon.y} color={stroke} />
              <text
                x={label.x} y={label.y}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={16} fontWeight={600} fill={stroke}
              >
                {id} ({cost})
              </text>
            </g>
          );
        })}

        <Cities />
      </svg>
      <div>{title}</div>
    </div>
  );
}

export function SetCoverStatic() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1rem', width: '100%' }}>
      <Panel title="Instance" />
      <Panel title={`Optimal cover (cost ${OPTIMAL_COST})`} chosen={OPTIMAL} />
    </div>
  );
}

export function SetCoverMap() {
  const [selected, setSelected] = useState(() => new Set<string>());

  const chosen = TOWERS.filter(t => selected.has(t.id));
  const cost = chosen.reduce((sum, t) => sum + t.cost, 0);
  const covered = new Set(chosen.flatMap(t => t.cities));
  const uncovered = CITIES.filter(c => !covered.has(c.id)).map(c => c.id);
  const isCover = uncovered.length === 0;
  const isOptimal = isCover && cost === OPTIMAL_COST;

  function toggle(id: string) {
    setSelected(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function cityStyle(city: number) {
    if (!covered.has(city)) return NODE_STYLES.plain;
    return isOptimal ? NODE_STYLES.optimal : NODE_STYLES.active;
  }

  return (
    // Fixed width: the figure shrinks to fit its content, so without this the
    // map would resize whenever the status text changed length.
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px', width: 480, maxWidth: '100%' }}>
      <svg viewBox={VIEW_BOX} style={SVG_STYLE}>
        {DRAW_ORDER.map(({ id, cost, color, box, icon, label }) => {
          const isChosen = selected.has(id);
          return (
            <g key={id} onClick={() => toggle(id)} style={{ cursor: 'pointer', userSelect: 'none' }}>
              <rect
                x={box.x} y={box.y} width={box.w} height={box.h} rx={box.r}
                fill={color}
                fillOpacity={isChosen ? 0.25 : 0.04}
                stroke={color}
                strokeWidth={isChosen ? 4 : 1.5}
                strokeDasharray={isChosen ? undefined : '6 5'}
              />
              <TowerIcon x={icon.x} y={icon.y} color={color} />
              <text
                x={label.x} y={label.y}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={16} fontWeight={isChosen ? 700 : 400} fill={color}
              >
                {id} ({cost})
              </text>
            </g>
          );
        })}
        <Cities styleFor={cityStyle} />
      </svg>

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
        {TOWERS.map(({ id, color }) => {
          const isChosen = selected.has(id);
          return (
            <button
              key={id}
              onClick={() => toggle(id)}
              aria-pressed={isChosen}
              style={{ border: `2px solid ${color}`, opacity: isChosen ? 1 : 0.6 }}
            >
              <span style={{ visibility: isChosen ? 'visible' : 'hidden' }}>✓ </span>Tower {id}
            </button>
          );
        })}
      </div>

      <div aria-live="polite" style={{ fontSize: '0.9em', textAlign: 'center', lineHeight: 1.6 }}>
        <div>Total cost: <strong>{cost}</strong></div>
        <div style={isOptimal ? { color: CHOSEN_COLOR, fontWeight: 600 } : undefined}>
          {isOptimal
            ? 'All cities covered at minimum cost'
            : isCover
              ? 'All cities covered, but there is a cheaper way'
              : `Not yet covered: ${uncovered.join(', ')}`}
        </div>
      </div>

      <div style={{ display: 'flex', gap: '8px' }}>
        <button onClick={() => setSelected(new Set())}>Reset</button>
        <button onClick={() => setSelected(new Set(OPTIMAL))}>Show optimal</button>
      </div>
    </div>
  );
}
