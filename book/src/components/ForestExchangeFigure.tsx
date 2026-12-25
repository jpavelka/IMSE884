import { useState, type KeyboardEvent } from 'react';
import { EDGE_STYLES } from './graphStyles';

/** A pair of indices into `VERTICES`. */
type Edge = [number, number];

const VERTICES = [
  { name: 'a', x: 40, y: 60 }, { name: 'b', x: 120, y: 40 }, { name: 'c', x: 200, y: 60 }, { name: 'd', x: 280, y: 40 },
  { name: 'e', x: 40, y: 180 }, { name: 'f', x: 120, y: 200 }, { name: 'g', x: 200, y: 180 }, { name: 'h', x: 280, y: 200 },
];
const [a, b, c, d, e, f, g, h] = VERTICES.keys();

/** Pairs of forests with |A| < |B|. */
const EXAMPLES: { A: Edge[]; B: Edge[] }[] = [
  // B reaches vertices that A leaves alone.
  { A: [[a, b], [a, e], [c, d], [c, g]], B: [[a, e], [b, e], [b, f], [c, d], [d, g], [g, h]] },
  // A touches every vertex, so no edge of B reaches a new one.
  { A: [[a, e], [b, f], [c, g], [d, h]], B: [[a, b], [b, c], [c, d], [e, f], [a, e]] },
  // Only one edge of B can be added.
  { A: [[a, b], [b, f], [e, f], [c, d], [d, h]], B: [[a, b], [a, e], [a, f], [c, d], [c, h], [b, c]] },
];

/** One color per piece of A, taken from its first vertex. Blue and red are kept for the edges. */
const PIECE_COLORS = [
  { fill: '#e9d5ff', stroke: '#9333ea', text: '#581c87' },
  { fill: '#fde68a', stroke: '#d97706', text: '#78350f' },
  { fill: '#99f6e4', stroke: '#0d9488', text: '#134e4a' },
  { fill: '#fbcfe8', stroke: '#db2777', text: '#831843' },
  { fill: '#d9f99d', stroke: '#65a30d', text: '#365314' },
  { fill: '#e2e8f0', stroke: '#64748b', text: '#1e293b' },
  { fill: '#fed7aa', stroke: '#c2410c', text: '#7c2d12' },
  { fill: '#a5f3fc', stroke: '#0891b2', text: '#164e63' },
];

const RADIUS = 14;

const sameEdge = ([u, v]: Edge, [x, y]: Edge) => (u === x && v === y) || (u === y && v === x);
const edgeName = ([u, v]: Edge) => `(${VERTICES[u].name}, ${VERTICES[v].name})`;

/** For each vertex, the first vertex of its piece of the forest. */
function pieces(forest: Edge[]) {
  const label = [...VERTICES.keys()];
  for (const [u, v] of forest) {
    const keep = Math.min(label[u], label[v]);
    const drop = Math.max(label[u], label[v]);
    label.forEach((l, i) => { if (l === drop) label[i] = keep; });
  }
  return label;
}

/** The edges of the path from `from` to `to` in a forest, or null if there is none. */
function path(forest: Edge[], from: number, to: number, seen = new Set<number>()): Edge[] | null {
  if (from === to) return [];
  seen.add(from);
  for (const edge of forest) {
    const next = edge[0] === from ? edge[1] : edge[1] === from ? edge[0] : null;
    if (next === null || seen.has(next)) continue;
    const rest = path(forest, next, to, seen);
    if (rest) return [edge, ...rest];
  }
  return null;
}

interface EdgeLook { stroke: string; sw: number; dash?: string }

function Panel({ title, piece, shape, edges, look, onChoose }: {
  title: string;
  piece: number[];
  /** The forest whose pieces are shaded. */
  shape: Edge[];
  edges: Edge[];
  look: (edge: Edge) => EdgeLook;
  onChoose?: (edge: Edge) => void;
}) {
  const line = ([u, v]: Edge) => ({ x1: VERTICES[u].x, y1: VERTICES[u].y, x2: VERTICES[v].x, y2: VERTICES[v].y });

  function onKeyDown(event: KeyboardEvent, edge: Edge) {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    onChoose!(edge);
  }

  return (
    <div style={{ flex: '1 1 260px', maxWidth: 360, textAlign: 'center' }}>
      <div style={{ fontWeight: 600, fontSize: '0.9em' }}>{title}</div>
      <svg viewBox="0 0 320 240" role="group" aria-label={title}
        style={{ display: 'block', width: '100%', height: 'auto', color: 'var(--text)' }}>
        {/* The opacity is on the group, so that overlapping shapes don't darken. */}
        {[...new Set(piece)].map(p => (
          <g key={p} opacity={0.28} stroke={PIECE_COLORS[p].stroke} fill={PIECE_COLORS[p].stroke}>
            {shape.filter(([u]) => piece[u] === p).map(edge => (
              <line key={edge.join()} {...line(edge)} strokeWidth={30} strokeLinecap="round" />
            ))}
            {VERTICES.map((v, i) => piece[i] === p && <circle key={v.name} cx={v.x} cy={v.y} r={RADIUS + 8} stroke="none" />)}
          </g>
        ))}

        {edges.map(edge => {
          const { stroke, sw, dash } = look(edge);
          return (
            <g key={edge.join()}
              {...(onChoose && {
                role: 'button', tabIndex: 0, 'aria-label': `Edge ${edgeName(edge)}`,
                onClick: () => onChoose(edge),
                onKeyDown: (event: KeyboardEvent) => onKeyDown(event, edge),
                style: { cursor: 'pointer' },
              })}>
              {onChoose && <line {...line(edge)} stroke="transparent" strokeWidth={14} />}
              <line {...line(edge)} stroke={stroke} strokeWidth={sw} strokeDasharray={dash} />
            </g>
          );
        })}

        {VERTICES.map(({ name, x, y }, i) => {
          const { fill, stroke, text } = PIECE_COLORS[piece[i]];
          return (
            <g key={name} style={{ pointerEvents: 'none' }}>
              <circle cx={x} cy={y} r={RADIUS} fill={fill} stroke={stroke} strokeWidth={2} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={text} fontSize={15}
                style={{ userSelect: 'none' }}>{name}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/** Adds edges of a forest B to a smaller forest A, shading the pieces of A on both. */
export function ForestExchangeFigure() {
  const [example, setExample] = useState(0);
  /** Edges of B moved into A, in order. */
  const [added, setAdded] = useState<Edge[]>([]);
  /** The last edge clicked that could not be added. */
  const [rejected, setRejected] = useState<Edge | null>(null);

  const { A: start, B } = EXAMPLES[example];
  const A = [...start, ...added];
  const piece = pieces(A);
  const done = A.length >= B.length;
  const escapes = ([u, v]: Edge) => piece[u] !== piece[v];
  const inA = (edge: Edge) => A.some(other => sameEdge(edge, other));
  const cycle = rejected && path(A, rejected[0], rejected[1]);
  const trapped = B.filter(edge => !escapes(edge));
  const members = [...new Set(piece)].map(p => ({ p, vertices: [...VERTICES.keys()].filter(i => piece[i] === p) }));

  function load(next: number) {
    setExample(next);
    setAdded([]);
    setRejected(null);
  }

  function choose(edge: Edge) {
    if (done || !escapes(edge)) return setRejected(edge);
    setRejected(null);
    setAdded([...added, edge]);
  }

  function lookA(edge: Edge): EdgeLook {
    if (rejected && sameEdge(edge, rejected) && !inA(edge)) return { ...EDGE_STYLES.wrong, dash: '6 5' };
    if (cycle?.some(other => sameEdge(edge, other))) return EDGE_STYLES.wrong;
    if (added.some(other => sameEdge(edge, other))) return EDGE_STYLES.active;
    return { stroke: 'currentColor', sw: 3 };
  }

  function lookB(edge: Edge): EdgeLook {
    if (rejected && sameEdge(edge, rejected)) return EDGE_STYLES.wrong;
    if (!done && escapes(edge)) return EDGE_STYLES.active;
    return EDGE_STYLES.plain;
  }

  function message() {
    if (rejected && inA(rejected)) return `${edgeName(rejected)} is already in A.`;
    if (done) return `Now |A| = |B| = ${B.length}, so the exchange property promises nothing more.`;
    if (rejected) return `Both ends of ${edgeName(rejected)} are in the same piece of A, so adding it would close the red cycle.`;
    const last = added.at(-1);
    const prompt = 'Click an edge of B that joins two pieces of A.';
    return last ? `Added ${edgeName(last)}, merging two pieces. ${done ? '' : prompt}` : prompt;
  }

  // The dashed edge of A's panel is the rejected edge, which is not in A.
  const shownA = rejected && !inA(rejected) && !escapes(rejected) ? [...A, rejected] : A;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {EXAMPLES.map((_, i) => (
          <button key={i} onClick={() => load(i)} aria-pressed={i === example}
            style={{ fontWeight: i === example ? 700 : 400 }}>
            Example {i + 1}
          </button>
        ))}
        <button onClick={() => load(example)} disabled={added.length === 0 && !rejected}>Reset</button>
      </div>

      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 24, width: '100%' }}>
        <Panel title={`Forest A: ${A.length} edges`} piece={piece} shape={A} edges={shownA} look={lookA} />
        <Panel title={`Forest B: ${B.length} edges`} piece={piece} shape={A} edges={B} look={lookB} onChoose={choose} />
      </div>

      <div aria-live="polite" style={{ fontSize: '0.9em', textAlign: 'center', minHeight: '3em', maxWidth: 520, color: 'var(--text-muted)' }}>
        {message()}
      </div>

      <div style={{ fontSize: '0.82em', textAlign: 'center' }}>
        <div style={{ marginBottom: 4 }}>Edges of B trapped inside each piece of A:</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6 }}>
          {members.map(({ p, vertices }) => (
            <span key={p} style={{ padding: '2px 6px', borderRadius: 4, whiteSpace: 'nowrap', border: `1.5px solid ${PIECE_COLORS[p].stroke}` }}>
              {`{${vertices.map(i => VERTICES[i].name).join(', ')}}`}: {trapped.filter(([u]) => piece[u] === p).length} of at most {vertices.length - 1}
            </span>
          ))}
        </div>
        <div style={{ marginTop: 6 }}>
          Trapped in total: {trapped.length} ≤ |A| = {A.length}{done ? ' = ' : ' < '}|B| = {B.length}
        </div>
      </div>
    </div>
  );
}
