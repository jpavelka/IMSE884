import React, { useState } from 'react';

// φ = (x₁∨x₂∨x₃) ∧ (¬x₁∨¬x₂∨x₃) ∧ (¬x₁∨x₂∨¬x₃)
// Vertex label format: [clause][x][variable], e.g. "1x2" = clause 1, literal x₂
const NODES = [
  { id: '2x1', x: 0.22, y: 1.00 },
  { id: '2x2', x: 0.47, y: 1.00 },
  { id: '2x3', x: 0.74, y: 1.00 },
  { id: '1x1', x: 0.00, y: 0.58 },
  { id: '1x2', x: 0.16, y: 0.27 },
  { id: '1x3', x: 0.26, y: 0.00 },
  { id: '3x1', x: 1.00, y: 0.58 },
  { id: '3x2', x: 0.83, y: 0.27 },
  { id: '3x3', x: 0.70, y: 0.00 },
];

// Cross-clause edges: omit pairs sharing the same variable with contradicting signs.
// Omitted: (1x1,2x1), (1x2,2x2), (1x1,3x1), (1x3,3x3), (2x2,3x2), (2x3,3x3)
const EDGES = [
  // Clause 1 ↔ Clause 2
  { from: '1x1', to: '2x2' },
  { from: '1x1', to: '2x3' },
  { from: '1x2', to: '2x1' },
  { from: '1x2', to: '2x3' },
  { from: '1x3', to: '2x1' },
  { from: '1x3', to: '2x2' },
  { from: '1x3', to: '2x3' },
  // Clause 1 ↔ Clause 3
  { from: '1x1', to: '3x2' },
  { from: '1x1', to: '3x3' },
  { from: '1x2', to: '3x1' },
  { from: '1x2', to: '3x2' },
  { from: '1x2', to: '3x3' },
  { from: '1x3', to: '3x1' },
  { from: '1x3', to: '3x2' },
  // Clause 2 ↔ Clause 3
  { from: '2x1', to: '3x1' },
  { from: '2x1', to: '3x2' },
  { from: '2x1', to: '3x3' },
  { from: '2x2', to: '3x1' },
  { from: '2x2', to: '3x3' },
  { from: '2x3', to: '3x1' },
  { from: '2x3', to: '3x2' },
];

// Literal signs per clause (true = negated), matching NODES ids "[clause]x[variable]"
const CLAUSES: { id: string; neg: boolean }[][] = [
  [{ id: '1x1', neg: false }, { id: '1x2', neg: false }, { id: '1x3', neg: false }],
  [{ id: '2x1', neg: true }, { id: '2x2', neg: true }, { id: '2x3', neg: false }],
  [{ id: '3x1', neg: true }, { id: '3x2', neg: false }, { id: '3x3', neg: true }],
];

const WIDTH = 480;
const HEIGHT = 336;
const NODE_RADIUS = 24;
const PAD = NODE_RADIUS + 4;

function toSvg(x: number, y: number) {
  return {
    x: PAD + x * (WIDTH - 2 * PAD),
    y: (HEIGHT - PAD) - y * (HEIGHT - 2 * PAD),
  };
}

export function CliqueReductionGraph() {
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null); // click-to-pin, for touch devices
  const selected = hovered ?? pinned;

  const pos = new Map(NODES.map(n => [n.id, toSvg(n.x, n.y)]));

  const adj = new Map<string, Set<string>>(NODES.map(n => [n.id, new Set<string>()]));
  for (const e of EDGES) {
    adj.get(e.from)!.add(e.to);
    adj.get(e.to)!.add(e.from);
  }

  const isNodeActive = (id: string) =>
    selected === null || selected === id || (adj.get(selected)?.has(id) ?? false);

  const isEdgeActive = (from: string, to: string) =>
    selected === null || from === selected || to === selected;

  const hoverProps = (id: string) => ({
    onMouseEnter: () => setHovered(id),
    onMouseLeave: () => setHovered(null),
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); setPinned(p => p === id ? null : id); },
  });

  const literalStyle = (id: string): React.CSSProperties => {
    const isSel = selected === id;
    const isAdj = selected !== null && (adj.get(selected)?.has(id) ?? false);
    return {
      cursor: 'pointer',
      padding: '1px 3px',
      borderRadius: 4,
      background: isSel ? 'var(--env-theorem-bg)' : 'transparent',
      outline: isSel ? '1.5px solid var(--link)' : isAdj ? '1px dashed var(--link)' : 'none',
      opacity: selected !== null && !isSel && !isAdj ? 0.5 : 1,
    };
  };

  return (
    <div onClick={() => setPinned(null)}>
    <div style={{ textAlign: 'center', marginBottom: 12, fontSize: '1.05em', lineHeight: 1.8 }}>
      {CLAUSES.map((clause, ci) => (
        <React.Fragment key={ci}>
          {ci > 0 && '\u00a0∧ '}
          <span style={{ whiteSpace: 'nowrap' }}>({clause.map((lit, li) => (
            <React.Fragment key={lit.id}>
              {li > 0 && ' ∨ '}
              <span {...hoverProps(lit.id)} style={literalStyle(lit.id)}>
                {lit.neg ? '¬' : ''}<i>x</i><sub>{lit.id[2]}</sub>
              </span>
            </React.Fragment>
          ))})
          </span>
        </React.Fragment>
      ))}
    </div>
    <svg
      width={WIDTH}
      height={HEIGHT}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ display: 'block', maxWidth: '100%', height: 'auto', color: 'var(--text)' }}
    >
      {EDGES.map((e, i) => {
        const s = pos.get(e.from)!;
        const t = pos.get(e.to)!;
        const active = isEdgeActive(e.from, e.to);
        return (
          <line
            key={i}
            x1={s.x} y1={s.y} x2={t.x} y2={t.y}
            stroke={active && selected !== null ? 'var(--link)' : 'currentColor'}
            strokeWidth={active && selected !== null ? 2.5 : 1.5}
            opacity={!active && selected !== null ? 0.35 : 1}
          />
        );
      })}

      {NODES.map(node => {
        const p = pos.get(node.id)!;
        const active = isNodeActive(node.id);
        const isSelected = selected === node.id;
        return (
          <g
            key={node.id}
            {...hoverProps(node.id)}
            style={{ cursor: 'pointer' }}
          >
            <circle
              cx={p.x} cy={p.y} r={NODE_RADIUS}
              fill={active && selected !== null ? 'var(--env-theorem-bg)' : 'var(--bg)'}
              stroke={active && selected !== null ? 'var(--link)' : 'currentColor'}
              strokeWidth={isSelected ? 2.5 : 1.5}
              strokeOpacity={!active && selected !== null ? 0.35 : 1}
              strokeDasharray={active && selected !== null && !isSelected ? '5 3' : undefined}
            />
            <text
              x={p.x} y={p.y}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={13}
              fill="currentColor"
              opacity={!active && selected !== null ? 0.45 : 1}
              style={{ userSelect: 'none' }}
            >
              <tspan dy="-2">{node.id[0]}-x</tspan>
              <tspan dy="5" fontSize="10">{node.id[2]}</tspan>
            </text>
          </g>
        );
      })}
    </svg>
    </div>
  );
}
