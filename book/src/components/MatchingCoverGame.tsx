import { useMemo, useState } from 'react';
import { NODE_STYLES, EDGE_STYLES } from './graphStyles';

interface Instance {
  vertices: { name: string; x: number; y: number }[];
  /** Pairs of indices into `vertices`. */
  edges: [number, number][];
}

const KINDS = ['Bipartite', 'Any graph'] as const;
type Kind = (typeof KINDS)[number];

const column = (names: string[], x: number) => names.map((name, i) => ({ name, x, y: 35 + 75 * i }));

const circle = (names: string[]) => names.map((name, i) => {
  const angle = (2 * Math.PI * i) / names.length - Math.PI / 2;
  return { name, x: 180 + 120 * Math.cos(angle), y: 147 + 120 * Math.sin(angle) };
});

/**
 * A random graph with no isolated vertices. Bipartite graphs have a matching of
 * at least three edges. The others are chosen to have a gap between the largest
 * matching and the smallest cover.
 */
function generate(kind: Kind): Instance {
  const bipartite = kind === 'Bipartite';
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
    const { matching, cover } = solve(instance);
    if (bipartite ? matching.size >= 3 : matching.size < cover.size) return instance;
  }
}

const BAD = '#dc2626';
const GOOD = '#16a34a';
const RADIUS = 16;
/** How far from the middle of its vertex a delivered token sits. */
const TOKEN_OFFSET = 27;

/** The number of chosen edges at each vertex. */
const degrees = ({ vertices, edges }: Instance, matching: Set<number>) =>
  vertices.map((_, v) => edges.filter((edge, e) => matching.has(e) && edge.includes(v)).length);

const isMatching = (instance: Instance, matching: Set<number>) =>
  degrees(instance, matching).every(d => d <= 1);

const uncovered = ({ edges }: Instance, cover: Set<number>) =>
  edges.flatMap(([u, v], e) => (cover.has(u) || cover.has(v) ? [] : [e]));

/** Every subset of {0, …, n − 1}. The graphs here are small enough to try them all. */
const subsets = (n: number) =>
  Array.from({ length: 1 << n }, (_, mask) => new Set([...Array(n).keys()].filter(i => mask & (1 << i))));

function solve(instance: Instance) {
  const matching = subsets(instance.edges.length)
    .filter(m => isMatching(instance, m))
    .reduce((best, m) => (m.size > best.size ? m : best));
  const cover = subsets(instance.vertices.length)
    .filter(c => uncovered(instance, c).length === 0)
    .reduce((best, c) => (c.size < best.size ? c : best));
  return { matching, cover };
}

/**
 * One endpoint from each chosen edge, picked to cover as many edges as possible.
 * Any vertex cover has to include at least these many vertices.
 */
function coverFrom(instance: Instance, matching: Set<number>) {
  let picks: number[][] = [[]];
  for (const e of matching) picks = picks.flatMap(pick => instance.edges[e].map(v => [...pick, v]));
  return picks
    .map(pick => new Set(pick))
    .reduce((best, c) => (uncovered(instance, c).length < uncovered(instance, best).length ? c : best));
}

/** A largest matching in which each edge has exactly one selected endpoint. */
function matchingFrom(instance: Instance, cover: Set<number>) {
  const usable = instance.edges.flatMap(([u, v], e) => (cover.has(u) !== cover.has(v) ? [e] : []));
  return subsets(usable.length)
    .map(picked => new Set([...picked].map(i => usable[i])))
    .filter(m => isMatching(instance, m))
    .reduce((best, m) => (m.size > best.size ? m : best));
}

const toggled = (set: Set<number>, item: number) => {
  const next = new Set(set);
  if (!next.delete(item)) next.add(item);
  return next;
};

/** Props that make an SVG group behave as a toggle button. */
const toggleButton = (label: string, pressed: boolean, onToggle: () => void) => ({
  role: 'button',
  tabIndex: 0,
  'aria-label': label,
  'aria-pressed': pressed,
  onClick: onToggle,
  // No focus ring from mouse clicks; the keyboard still focuses.
  onMouseDown: (e: React.MouseEvent) => e.preventDefault(),
  onKeyDown: (e: React.KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onToggle();
  },
  style: { cursor: 'pointer' },
});

export function MatchingCoverGame() {
  const [kind, setKind] = useState<Kind>('Bipartite');
  const [instance, setInstance] = useState(() => generate('Bipartite'));
  const [matching, setMatching] = useState<Set<number>>(() => new Set());
  const [cover, setCover] = useState<Set<number>>(() => new Set());
  /** Which side was last built from the other, until the next change. */
  const [built, setBuilt] = useState<'cover' | 'matching' | null>(null);

  const { vertices, edges } = instance;
  const degree = degrees(instance, matching);
  const bare = uncovered(instance, cover);
  const shared = vertices.flatMap((_, v) => (degree[v] > 1 ? [v] : []));
  const best = useMemo(() => solve(instance), [instance]);
  const feasible = shared.length === 0 && bare.length === 0;
  const optimal = feasible && matching.size === cover.size;

  // Each chosen edge sends its token to a selected endpoint. Where there is a
  // choice, take the busier one, so that a doubled-up vertex shows.
  const tokens = [...matching].map(e => {
    const [u, v] = edges[e];
    const ends = [u, v].filter(w => cover.has(w)).sort((a, b) => degree[b] - degree[a]);
    return { edge: e, at: ends.length > 0 ? ends[0] : null };
  });
  const held = vertices.map((_, v) => tokens.filter(t => t.at === v).length);

  /** Chosen edges' selected endpoints, counted edge by edge. */
  const middle = [...matching].reduce((sum, e) => sum + edges[e].filter(w => cover.has(w)).length, 0);

  function show(nextMatching: Set<number>, nextCover: Set<number>, from: typeof built = null) {
    setMatching(nextMatching);
    setCover(nextCover);
    setBuilt(from);
  }

  const clear = () => show(new Set(), new Set());

  function newGraph(next: Kind) {
    setKind(next);
    setInstance(generate(next));
    clear();
  }

  function tokenPosition(e: number, at: number | null) {
    const [u, v] = edges[e];
    if (at === null) {
      return { x: (vertices[u].x + vertices[v].x) / 2, y: (vertices[u].y + vertices[v].y) / 2 };
    }
    const from = vertices[at];
    const to = vertices[at === u ? v : u];
    const t = TOKEN_OFFSET / Math.hypot(to.x - from.x, to.y - from.y);
    return { x: from.x + t * (to.x - from.x), y: from.y + t * (to.y - from.y) };
  }

  function message() {
    if (matching.size === 0 && cover.size === 0) {
      return 'Click edges to build a matching, or vertices to build a vertex cover. Then build the other one from it.';
    }
    if (built === 'cover' && bare.length > 0) {
      return (
        <span style={{ color: BAD }}>
          A cover needs at least one endpoint of each chosen edge. The best choice of one apiece still misses{' '}
          {bare.length} {bare.length === 1 ? 'edge' : 'edges'} (dashed).
        </span>
      );
    }
    if (built === 'matching' && matching.size < cover.size) {
      return (
        <span style={{ color: BAD }}>
          Each matching edge needs a selected vertex to itself. Only {matching.size} of your {cover.size} selected
          vertices can get one.
        </span>
      );
    }
    if (shared.length > 0) {
      const names = shared.map(v => vertices[v].name).join(', ');
      return <span style={{ color: BAD }}>Not a matching: more than one chosen edge at {names}.</span>;
    }
    if (bare.length > 0) {
      return (
        <span style={{ color: BAD }}>
          Not a vertex cover: {bare.length} {bare.length === 1 ? 'edge has' : 'edges have'} no selected endpoint (dashed).
        </span>
      );
    }
    if (optimal) {
      return (
        <strong style={{ color: GOOD }}>
          No gap! No matching can have more than {cover.size} edges, and no cover can have fewer than {matching.size} vertices.
        </strong>
      );
    }
    const gap = cover.size - matching.size;
    const found = `Every chosen edge has a vertex to itself. Gap: ${gap}.`;
    if (matching.size === best.matching.size && cover.size === best.cover.size) {
      return `${found} This matching and this cover are both as good as they get, so on this graph the gap never closes.`;
    }
    return `${found} Can you close it?`;
  }

  // Each step of the bound needs one rule, and is flagged when that rule is
  // broken, even if the two numbers happen to be in order anyway.
  const guaranteed = [
    tokens.every(t => t.at !== null),
    vertices.every((_, v) => !cover.has(v) || degree[v] <= 1),
  ];

  const counts = [
    { value: matching.size, label: 'chosen edges' },
    { value: middle, label: 'selected endpoints, edge by edge' },
    { value: cover.size, label: 'selected vertices' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {KINDS.map(k => (
          <button key={k} onClick={() => newGraph(k)} aria-pressed={k === kind}
            style={{ fontWeight: k === kind ? 700 : 400 }}>
            {k}
          </button>
        ))}
        <button onClick={() => newGraph(kind)}>New graph</button>
      </div>

      <svg viewBox="0 0 360 295" role="group" aria-label="Graph for building a matching and a vertex cover"
        style={{ display: 'block', width: 'min(100%, 26em)', color: 'var(--text)' }}>
        {edges.map(([u, v], e) => {
          const chosen = matching.has(e);
          const missed = cover.size > 0 && bare.includes(e);
          const clash = chosen && (degree[u] > 1 || degree[v] > 1);
          const { stroke, sw } = clash ? EDGE_STYLES.wrong
            : chosen ? (optimal ? EDGE_STYLES.optimal : EDGE_STYLES.active)
            : missed ? { stroke: BAD, sw: EDGE_STYLES.plain.sw }
            : EDGE_STYLES.plain;
          const ends = { x1: vertices[u].x, y1: vertices[u].y, x2: vertices[v].x, y2: vertices[v].y };
          const name = `Edge ${vertices[u].name}–${vertices[v].name}${missed ? ', uncovered' : ''}`;
          return (
            <g key={e} {...toggleButton(name, chosen, () => show(toggled(matching, e), cover))}>
              <line {...ends} stroke={stroke} strokeWidth={chosen ? sw + 1.5 : sw} strokeDasharray={missed ? '6 5' : undefined} />
              {/* Invisible, wider target. */}
              <line {...ends} stroke="transparent" strokeWidth={16} />
            </g>
          );
        })}

        {vertices.map(({ name, x, y }, v) => {
          const selected = cover.has(v);
          const { fill, stroke, text, sw } = held[v] > 1 ? NODE_STYLES.wrong
            : !selected ? NODE_STYLES.plain
            : optimal ? NODE_STYLES.optimal
            : NODE_STYLES.active;
          return (
            <g key={name} {...toggleButton(`Vertex ${name}`, selected, () => show(matching, toggled(cover, v)))}>
              <circle cx={x} cy={y} r={RADIUS} fill={fill} stroke={stroke} strokeWidth={selected ? sw + 2 : sw} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fill={text} fontSize={15}>{name}</text>
            </g>
          );
        })}

        {tokens.map(({ edge, at }) => {
          const { x, y } = tokenPosition(edge, at);
          const bad = at === null || held[at] > 1;
          return (
            <g key={edge} aria-hidden="true"
              style={{ transform: `translate(${x}px, ${y}px)`, transition: 'transform 0.35s', pointerEvents: 'none' }}>
              <circle r={8} fill={bad ? BAD : optimal ? GOOD : '#2563eb'} stroke="var(--bg)" strokeWidth={2} />
              {/* A token with nowhere to go. */}
              {at === null && <text textAnchor="middle" dominantBaseline="central" fill="#fff" fontSize={11} fontWeight={700}>?</text>}
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'center', gap: 8 }}>
        {counts.map(({ value, label }, i) => {
          const holds = i === 0 || guaranteed[i - 1];
          const symbol = i > 0 && counts[i - 1].value > value ? '>' : holds ? '≤' : '≤?';
          return (
            <div key={label} style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
              {i > 0 && (
                <span style={{ fontSize: '1.4em', color: holds ? 'var(--text)' : BAD, fontWeight: holds ? 400 : 700 }}>
                  {symbol}
                </span>
              )}
              <div style={{ textAlign: 'center', width: '6.5em' }}>
                <div style={{ fontSize: '1.4em', fontWeight: 700 }}>{value}</div>
                <div style={{ fontSize: '0.75em', color: 'var(--text-muted)' }}>{label}</div>
              </div>
            </div>
          );
        })}
      </div>

      <div aria-live="polite" style={{ fontSize: '0.875em', color: 'var(--text-muted)', textAlign: 'center', minHeight: '3.5em', maxWidth: 480 }}>
        {message()}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => show(matching, coverFrom(instance, matching), 'cover')}
          disabled={matching.size === 0 || shared.length > 0}>
          Cover from my matching
        </button>
        <button onClick={() => show(matchingFrom(instance, cover), cover, 'matching')} disabled={cover.size === 0}>
          Matching from my cover
        </button>
        <button onClick={clear} disabled={matching.size === 0 && cover.size === 0}>Clear</button>
        <button onClick={() => show(best.matching, best.cover)}>Show the best of each</button>
      </div>
    </div>
  );
}
