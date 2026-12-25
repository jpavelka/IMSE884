import { useMemo, useState } from 'react';
import { NODE_STYLES, EDGE_STYLES } from './graphStyles';

interface Instance {
  vertices: { name: string; x: number; y: number }[];
  /** Pairs of indices into `vertices`. */
  edges: [number, number][];
}

const column = (names: string[], x: number) => names.map((name, i) => ({ name, x, y: 35 + 75 * i }));

const circle = (names: string[]) => names.map((name, i) => {
  const angle = (2 * Math.PI * i) / names.length - Math.PI / 2;
  return { name, x: 180 + 120 * Math.cos(angle), y: 147 + 120 * Math.sin(angle) };
});

/**
 * The graph the figure opens with, which the surrounding text walks through: a
 * triangle a, c, e with an edge hanging off each corner and a second one off a.
 */
const EXAMPLE: Instance = {
  vertices: circle(['a', 'b', 'c', 'd', 'e', 'f', 'g']),
  // a–g comes last so that `solve` picks the matching a–b, c–d, e–f.
  edges: [[0, 2], [2, 4], [4, 0], [0, 1], [2, 3], [4, 5], [0, 6]],
};

/**
 * A random graph with no isolated vertices. Bipartite graphs have a largest
 * matching of three edges, so that neither whole side is a smallest cover.
 */
function generate(bipartite: boolean): Instance {
  const vertices = bipartite
    ? [...column(['a', 'b', 'c', 'd'], 80), ...column(['1', '2', '3', '4'], 280)]
    : circle(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
  const pairs = vertices.flatMap((_, u) => vertices.flatMap((_, v): [number, number][] =>
    u < v && (!bipartite || (u < 4 && v >= 4)) ? [[u, v]] : []));
  for (;;) {
    const edges = pairs.filter(() => Math.random() < (bipartite ? 0.5 : 0.42));
    if (edges.length < 7 || edges.length > (bipartite ? 9 : 10)) continue;
    if (vertices.some((_, v) => !edges.some(edge => edge.includes(v)))) continue;
    const instance = { vertices, edges };
    if (!bipartite || solve(instance).matching.size === 3) return instance;
  }
}

const MATCHING_COLOR = EDGE_STYLES.active.stroke;
const COVER_STYLE = { fill: '#fed7aa', stroke: '#ea580c', text: '#7c2d12', sw: 2 };
const RADIUS = 16;

/** Every subset of {0, …, n − 1}. The graphs here are small enough to try them all. */
const subsets = (n: number) =>
  Array.from({ length: 1 << n }, (_, mask) => new Set([...Array(n).keys()].filter(i => mask & (1 << i))));

/** A largest matching (edge indices) and a smallest vertex cover (vertex indices). */
function solve({ vertices, edges }: Instance) {
  const isMatching = (chosen: Set<number>) => {
    const ends = [...chosen].flatMap(e => edges[e]);
    return new Set(ends).size === ends.length;
  };
  const isCover = (chosen: Set<number>) => edges.every(([u, v]) => chosen.has(u) || chosen.has(v));
  const matching = subsets(edges.length)
    .filter(isMatching)
    .reduce((best, m) => (m.size > best.size ? m : best));
  const cover = subsets(vertices.length)
    .filter(isCover)
    .reduce((best, c) => (c.size < best.size ? c : best));
  return { matching, cover };
}

/** Shows a largest matching and a smallest vertex cover of a graph. */
export function MatchingCoverFigure() {
  const [bipartite, setBipartite] = useState(false);
  const [instance, setInstance] = useState(EXAMPLE);

  const { vertices, edges } = instance;
  const { matching, cover } = useMemo(() => solve(instance), [instance]);

  function newGraph(next: boolean) {
    setBipartite(next);
    setInstance(generate(next));
  }

  const listEdges = [...matching].map(e => edges[e].map(v => vertices[v].name).join('–')).join(', ');
  const listCover = [...cover].map(v => vertices[v].name).join(', ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ display: 'flex', columnGap: 48, rowGap: 16, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' }}>
        <button type="button" role="switch" aria-checked={bipartite} onClick={() => newGraph(!bipartite)}
          style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 0, border: 'none', background: 'none', color: 'inherit', font: 'inherit', cursor: 'pointer' }}>
          Bipartite
          <span aria-hidden="true" style={{ width: 56, height: 24, borderRadius: 999, background: bipartite ? MATCHING_COLOR : 'var(--text-muted)', position: 'relative', transition: 'background 0.2s' }}>
            <span style={{ position: 'absolute', top: 0, left: bipartite ? 8 : 27, fontSize: 12, fontWeight: 600, lineHeight: '24px', color: '#fff' }}>
              {bipartite ? 'Yes' : 'No'}
            </span>
            <span style={{ position: 'absolute', top: 3, left: bipartite ? 35 : 3, width: 18, height: 18, borderRadius: '50%', background: '#fff', transition: 'left 0.2s' }} />
          </span>
        </button>
        <button onClick={() => newGraph(bipartite)}>New graph</button>
      </div>

      <svg viewBox="0 0 360 295" role="img"
        aria-label={`A graph with a largest matching ${listEdges} and a smallest vertex cover ${listCover}.`}
        style={{ display: 'block', width: 'min(100%, 26em)', color: 'var(--text)' }}>
        {/* A band around each matching edge: a cover needs a vertex inside it. */}
        {[...matching].map(e => {
          const [u, v] = edges[e];
          return (
            <line key={e} x1={vertices[u].x} y1={vertices[u].y} x2={vertices[v].x} y2={vertices[v].y}
              stroke={MATCHING_COLOR} strokeWidth={2 * RADIUS + 14}
              strokeLinecap="round" opacity={0.18} />
          );
        })}

        {edges.map(([u, v], e) => {
          const chosen = matching.has(e);
          const { stroke, sw } = chosen ? EDGE_STYLES.active : EDGE_STYLES.plain;
          return (
            <line key={e} x1={vertices[u].x} y1={vertices[u].y} x2={vertices[v].x} y2={vertices[v].y}
              stroke={stroke} strokeWidth={chosen ? sw + 1.5 : sw} />
          );
        })}

        {vertices.map(({ name, x, y }, v) => {
          const selected = cover.has(v);
          const { fill, stroke, text, sw } = selected ? COVER_STYLE : NODE_STYLES.plain;
          return (
            <g key={name}>
              <circle cx={x} cy={y} r={RADIUS} fill={fill} stroke={stroke} strokeWidth={selected ? sw + 2 : sw} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={text} fontSize={15}>{name}</text>
            </g>
          );
        })}
      </svg>

      <div aria-live="polite" style={{ fontSize: '0.875em', color: 'var(--text-muted)', textAlign: 'center', minHeight: '3.5em', maxWidth: 480 }}>
        Largest matching: {matching.size} edges. Smallest vertex cover: {cover.size} vertices.{' '}
        {matching.size === cover.size ? 'The sizes are equal.' : 'There is a gap.'}
      </div>
    </div>
  );
}
