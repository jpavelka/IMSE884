import { useState } from 'react';
import { NODE_STYLES, EDGE_STYLES } from './graphStyles';

interface Board {
  n: number;
  /** Squares that have been cut out of the board, numbered row by row. */
  holes: Set<number>;
}

const SIZES = [
  { label: 'Small', n: 5, holes: 6 },
  { label: 'Large', n: 6, holes: 10 },
];

const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const GOOD = '#16a34a';
const BAD = '#dc2626';

/** The squares of the board that a knight on the given square attacks. */
export function attacks({ n, holes }: Board, square: number): number[] {
  const row = Math.floor(square / n);
  const col = square % n;
  return JUMPS.flatMap(([dr, dc]) => {
    const r = row + dr;
    const c = col + dc;
    const to = r * n + c;
    return r >= 0 && r < n && c >= 0 && c < n && !holes.has(to) ? [to] : [];
  });
}

const isDark = (n: number, square: number) => (Math.floor(square / n) + (square % n)) % 2 === 1;

/**
 * A largest set of non-attacking knights. Every jump changes color, so the
 * attack graph is bipartite: find a maximum matching by augmenting paths, then
 * read off a maximum independent set as in König's theorem.
 */
export function solve(board: Board): number[] {
  const squares = [...Array(board.n * board.n).keys()].filter(s => !board.holes.has(s));
  const light = squares.filter(s => !isDark(board.n, s));
  const partner = new Map<number, number>(); // dark square → matched light square

  function augment(from: number, seen: Set<number>): boolean {
    for (const to of attacks(board, from)) {
      if (seen.has(to)) continue;
      seen.add(to);
      const other = partner.get(to);
      if (other === undefined || augment(other, seen)) {
        partner.set(to, from);
        return true;
      }
    }
    return false;
  }
  for (const s of light) augment(s, new Set());

  // Everything reachable by alternating paths from the unmatched light squares.
  const matched = new Set(partner.values());
  const reachedLight = new Set(light.filter(s => !matched.has(s)));
  const reachedDark = new Set<number>();
  const queue = [...reachedLight];
  for (const from of queue) {
    for (const to of attacks(board, from)) {
      if (reachedDark.has(to)) continue;
      reachedDark.add(to);
      const next = partner.get(to);
      if (next !== undefined && !reachedLight.has(next)) {
        reachedLight.add(next);
        queue.push(next);
      }
    }
  }
  return squares.filter(s => (isDark(board.n, s) ? !reachedDark.has(s) : reachedLight.has(s)));
}

/**
 * A board with random holes, chosen so that filling one color is not optimal
 * (otherwise the puzzle is too easy).
 */
export function generate({ n, holes: count }: (typeof SIZES)[number]): Board {
  for (;;) {
    const holes = new Set<number>();
    while (holes.size < count) holes.add(Math.floor(Math.random() * n * n));
    const board = { n, holes };
    const colors = [0, 0];
    for (let s = 0; s < n * n; s++) if (!holes.has(s)) colors[isDark(n, s) ? 1 : 0]++;
    if (solve(board).length > Math.max(...colors)) return board;
  }
}

interface ViewProps {
  board: Board;
  knights: Set<number>;
  attacked: Set<number>;
  solved: boolean;
  onToggle: (square: number) => void;
}

const squareLabel = ({ knights, attacked, board: { n } }: ViewProps, s: number) =>
  `Row ${Math.floor(s / n) + 1}, column ${(s % n) + 1}${knights.has(s) ? ', knight' : ''}${attacked.has(s) ? ', attacked' : ''}`;

function BoardView(props: ViewProps) {
  const { board: { n, holes }, knights, attacked, onToggle } = props;
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${n}, 1fr)`, width: `min(100%, ${n * 2.8}em)` }}>
      {Array.from({ length: n * n }, (_, s) => {
        if (holes.has(s)) return <div key={s} style={{ aspectRatio: '1' }} />;
        const knight = knights.has(s);
        const threatened = attacked.has(s);
        return (
          <button key={s} onClick={() => onToggle(s)} aria-pressed={knight} aria-label={squareLabel(props, s)}
            style={{
              aspectRatio: '1',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 0,
              borderRadius: 0,
              border: '1px solid var(--border)',
              // Fixed board colors, so the black knight reads in both themes.
              background: knight && threatened ? '#fca5a5' : isDark(n, s) ? '#b9986f' : '#f0e2c8',
              color: '#111',
              fontSize: knight ? '1.7em' : '1em',
              lineHeight: 1,
            }}>
            {knight ? '♞\uFE0E' : threatened ? <span style={{ color: BAD }}>•</span> : ''}
          </button>
        );
      })}
    </div>
  );
}

/**
 * The same board as a graph: a vertex in the middle of each square and an edge
 * for each knight jump. A square is 45 units wide, about its size on screen, so
 * that stroke widths can be given directly.
 */
function GraphView(props: ViewProps) {
  const { board, knights, attacked, solved, onToggle } = props;
  const { n, holes } = board;
  const squares = [...Array(n * n).keys()].filter(s => !holes.has(s));
  const size = 45;
  const x = (s: number) => ((s % n) + 0.5) * size;
  const y = (s: number) => (Math.floor(s / n) + 0.5) * size;
  // Each edge once, with the edges joining two knights drawn last, on top.
  const inConflict = ([a, b]: number[]) => knights.has(a) && knights.has(b);
  const edges = squares
    .flatMap(a => attacks(board, a).filter(b => b > a).map(b => [a, b]))
    .sort((e, f) => Number(inConflict(e)) - Number(inConflict(f)));

  return (
    <svg viewBox={`0 0 ${n * size} ${n * size}`} role="group" aria-label="Graph of knight jumps"
      style={{ display: 'block', width: `min(100%, ${n * 2.8}em)`, color: 'var(--text)' }}>
      {edges.map(edge => {
        const [a, b] = edge;
        const conflict = inConflict(edge);
        const { stroke, sw } = conflict ? EDGE_STYLES.wrong : EDGE_STYLES.plain;
        return (
          <line key={`${a}-${b}`} x1={x(a)} y1={y(a)} x2={x(b)} y2={y(b)}
            stroke={stroke} strokeWidth={sw} opacity={conflict ? 1 : 0.4} />
        );
      })}
      {squares.map(s => {
        const knight = knights.has(s);
        const threatened = attacked.has(s);
        const { fill, stroke, sw } = !knight ? NODE_STYLES.plain
          : threatened ? NODE_STYLES.wrong
          : solved ? NODE_STYLES.optimal
          : NODE_STYLES.active;
        return (
          <g key={s} role="button" tabIndex={0} aria-pressed={knight} aria-label={squareLabel(props, s)}
            onClick={() => onToggle(s)}
            // No focus ring from mouse clicks; the keyboard still focuses.
            onMouseDown={e => e.preventDefault()}
            onKeyDown={e => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              e.preventDefault();
              onToggle(s);
            }}
            style={{ cursor: 'pointer' }}>
            {/* Invisible, larger target: the whole square is clickable. */}
            <rect x={x(s) - size / 2} y={y(s) - size / 2} width={size} height={size} fill="transparent" />
            {/* A chosen vertex is larger and filled with its outline color. */}
            <circle cx={x(s)} cy={y(s)} r={knight ? 11 : 7}
              fill={knight ? stroke : fill} stroke={stroke} strokeWidth={sw} />
            {!knight && threatened && <circle cx={x(s)} cy={y(s)} r={3} fill={BAD} />}
          </g>
        );
      })}
    </svg>
  );
}

export function KnightsPuzzle() {
  const [asGraph, setAsGraph] = useState(false);
  const [size, setSize] = useState(SIZES[0]);
  const [board, setBoard] = useState(() => generate(SIZES[0]));
  const [knights, setKnights] = useState<Set<number>>(() => new Set());

  const View = asGraph ? GraphView : BoardView;
  const best = solve(board).length;
  const attacked = new Set([...knights].flatMap(s => attacks(board, s)));
  const conflicts = [...knights].filter(s => attacked.has(s)).length;
  const solved = conflicts === 0 && knights.size === best;

  function newBoard(next: (typeof SIZES)[number]) {
    setSize(next);
    setBoard(generate(next));
    setKnights(new Set());
  }

  function toggle(square: number) {
    setKnights(prev => {
      const next = new Set(prev);
      if (!next.delete(square)) next.add(square);
      return next;
    });
  }

  function message() {
    if (solved) return <strong style={{ color: GOOD }}>Solved! No more than {best} knights fit on this board.</strong>;
    if (conflicts > 0) return <span style={{ color: BAD }}>{conflicts} knights are under attack.</span>;
    if (knights.size === 0) return `Click ${asGraph ? 'vertices' : 'squares'} to place knights. At most ${best} fit without attacking each other.`;
    return `No attacks so far. ${best - knights.size} more to go.`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {SIZES.map(s => (
          <button key={s.label} onClick={() => newBoard(s)} aria-pressed={s === size}
            style={{ fontWeight: s === size ? 700 : 400 }}>
            {s.label}
          </button>
        ))}
      </div>

      <View board={board} knights={knights} attacked={attacked} solved={solved} onToggle={toggle} />

      <div aria-live="polite" style={{ fontSize: '0.875em', color: 'var(--text-muted)', textAlign: 'center', minHeight: '3em', maxWidth: 480 }}>
        <div>Knights placed: {knights.size}</div>
        <div>{message()}</div>
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => setKnights(new Set())} disabled={knights.size === 0}>Clear</button>
        <button onClick={() => setKnights(new Set(solve(board)))}>Show a solution</button>
        <button onClick={() => newBoard(size)}>New board</button>
        <button onClick={() => setAsGraph(!asGraph)}>{asGraph ? 'Board view' : 'Graph view'}</button>
      </div>
    </div>
  );
}
