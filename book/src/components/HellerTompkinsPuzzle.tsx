import { useState } from 'react';

/** 0 and 1 stand for M₁ and M₂. */
type Side = 0 | 1;

interface Size {
  label: string;
  rows: number;
  /** Columns with two nonzero entries, each of which constrains the partition. */
  pairs: number;
  /** Columns with one nonzero entry, which constrain nothing. */
  singles: number;
}

const SIZES: Size[] = [
  { label: 'Small', rows: 4, pairs: 5, singles: 0 },
  { label: 'Medium', rows: 6, pairs: 8, singles: 1 },
  { label: 'Large', rows: 8, pairs: 11, singles: 1 },
];

const SIDE_NAMES = ['M₁', 'M₂'];
const SIDE_COLORS = ['#2563eb', '#d97706'];
const GOOD = '#16a34a';
const BAD = '#dc2626';
const PICK = '#9333ea';

function shuffle<T>(items: T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const randomSign = () => (Math.random() < 0.5 ? 1 : -1);

/**
 * A random matrix that meets the Heller–Tompkins criteria, TU half of the time.
 * A hidden partition is drawn first, and every column is signed to agree with it.
 * To get a matrix that is not TU, one column on a cycle then has its rule reversed.
 */
function generate({ rows, pairs, singles }: Size): number[][] {
  const tu = Math.random() < 0.5;
  for (;;) {
    const hidden = Array.from({ length: rows }, () => (Math.random() < 0.5 ? 0 : 1));

    // A random spanning tree on the rows ties them all together, so the only
    // valid partitions are the hidden one and its mirror image.
    const order = shuffle([...hidden.keys()]);
    const edges = order.slice(1).map((v, i) => [order[Math.floor(Math.random() * (i + 1))], v]);
    const used = new Set(edges.map(([u, v]) => `${Math.min(u, v)},${Math.max(u, v)}`));
    const unused: number[][] = [];
    for (let u = 0; u < rows; u++)
      for (let v = u + 1; v < rows; v++)
        if (!used.has(`${u},${v}`)) unused.push([u, v]);
    edges.push(...shuffle(unused).slice(0, pairs - edges.length));

    // Insist on both kinds of column, so that both rules come into play.
    const crossing = edges.filter(([u, v]) => hidden[u] !== hidden[v]).length;
    if (crossing === 0 || crossing === edges.length) continue;

    // The edges after the first rows - 1 are outside the tree, so each closes a
    // cycle, and reversing its rule leaves no valid partition.
    const reversed = tu ? -1 : rows - 1 + Math.floor(Math.random() * (edges.length - rows + 1));

    const columns = edges.map(([u, v], e) => {
      const column = Array<number>(rows).fill(0);
      column[u] = randomSign();
      column[v] = (hidden[u] !== hidden[v]) !== (e === reversed) ? column[u] : -column[u];
      return column;
    });
    for (let k = 0; k < singles; k++) {
      const column = Array<number>(rows).fill(0);
      column[Math.floor(Math.random() * rows)] = randomSign();
      columns.push(column);
    }

    const shuffled = shuffle(columns);
    return hidden.map((_, i) => shuffled.map(column => column[i]));
  }
}

/** Exact determinant of a square integer matrix, by Bareiss elimination. */
function determinant(matrix: number[][]): number {
  const a = matrix.map(row => [...row]);
  const n = a.length;
  let sign = 1;
  let previous = 1;
  for (let k = 0; k < n - 1; k++) {
    if (a[k][k] === 0) {
      const swap = a.findIndex((row, i) => i > k && row[k] !== 0);
      if (swap < 0) return 0;
      [a[k], a[swap]] = [a[swap], a[k]];
      sign = -sign;
    }
    for (let i = k + 1; i < n; i++)
      for (let j = k + 1; j < n; j++)
        a[i][j] = (a[i][j] * a[k][k] - a[i][k] * a[k][j]) / previous;
    previous = a[k][k];
  }
  return sign * a[n - 1][n - 1];
}

/** The numbers, counted from 1, as a list such as "1, 4, 5". */
const list = (indices: number[]) => indices.map(i => i + 1).join(', ') || 'none';
const signed = (x: number) => (x < 0 ? `−${-x}` : `${x}`);

type Status = 'free' | 'pending' | 'good' | 'bad';

function columnStatus(matrix: number[][], sides: (Side | null)[], j: number): Status {
  const [u, v] = matrix.flatMap((row, i) => (row[j] === 0 ? [] : [i]));
  if (v === undefined) return 'free';
  if (sides[u] === null || sides[v] === null) return 'pending';
  const sameSign = matrix[u][j] === matrix[v][j];
  return sameSign === (sides[u] !== sides[v]) ? 'good' : 'bad';
}

const STATUS_MARKS: Record<Status, { mark: string; color: string; label: string }> = {
  free: { mark: '–', color: 'var(--text-muted)', label: 'nothing to check' },
  pending: { mark: '·', color: 'var(--text-muted)', label: 'not yet decided' },
  good: { mark: '✓', color: GOOD, label: 'rule satisfied' },
  bad: { mark: '✗', color: BAD, label: 'rule broken' },
};

const tint = (c: string) => `color-mix(in srgb, ${c} 18%, transparent)`;
const cellStyle = { display: 'flex', alignItems: 'center', justifyContent: 'center' } as const;

export function HellerTompkinsPuzzle() {
  const [size, setSize] = useState(SIZES[1]);
  const [matrix, setMatrix] = useState(() => generate(SIZES[1]));
  const [sides, setSides] = useState<(Side | null)[]>(() => Array(SIZES[1].rows).fill(null));
  const [picked, setPicked] = useState<number[]>([]);

  const n = matrix[0].length;
  const statuses = Array.from({ length: n }, (_, j) => columnStatus(matrix, sides, j));
  const unassigned = sides.filter(s => s === null).length;
  const broken = statuses.filter(s => s === 'bad').length;
  const solved = unassigned === 0 && broken === 0;

  // The chosen columns, with every row they have a nonzero entry in.
  const touched = matrix.flatMap((row, i) => (picked.some(j => row[j] !== 0) ? [i] : []));
  const det = picked.length > 0 && picked.length === touched.length
    ? determinant(touched.map(i => picked.map(j => matrix[i][j])))
    : null;
  const refuted = det !== null && Math.abs(det) > 1;
  const untouched = unassigned === sides.length && picked.length === 0;

  function clear(rows: number) {
    setSides(Array(rows).fill(null));
    setPicked([]);
  }

  function newMatrix(next: Size) {
    setSize(next);
    setMatrix(generate(next));
    clear(next.rows);
  }

  function togglePick(j: number) {
    setPicked(prev => (prev.includes(j) ? prev.filter(k => k !== j) : [...prev, j].sort((a, b) => a - b)));
  }

  /** Choosing the set a row is already in takes it back out. */
  function assign(i: number, side: Side) {
    setSides(prev => prev.map((s, k) => (k !== i ? s : s === side ? null : side)));
  }

  function partitionMessage() {
    if (solved) {
      const members = (side: Side) => list(sides.flatMap((s, i) => (s === side ? [i] : [])));
      return (
        <strong style={{ color: GOOD }}>
          Every column obeys the rule, so A is TU. Rows in M₁: {members(0)}. Rows in M₂: {members(1)}.
        </strong>
      );
    }
    if (broken > 0) return `${broken} ${broken === 1 ? 'column breaks' : 'columns break'} the rule.`;
    if (unassigned === sides.length) return 'If A is TU, put each row in M₁ or M₂ so that every column obeys the rule.';
    return `No broken columns so far. ${unassigned} ${unassigned === 1 ? 'row' : 'rows'} to go.`;
  }

  function submatrixMessage() {
    if (picked.length === 0) return 'If A is not TU, click column numbers to pick a submatrix with a bad determinant.';
    const columns = `${picked.length === 1 ? 'column' : 'columns'} ${list(picked)}`;
    const rows = `${touched.length === 1 ? 'row' : 'rows'} ${list(touched)}`;
    if (det === null) {
      return `The nonzeros in ${columns} lie in ${rows}. A square submatrix needs as many rows as columns.`;
    }
    const found = `The submatrix on ${rows} and ${columns} has determinant ${signed(det)}`;
    if (refuted) return <strong style={{ color: GOOD }}>{found}, so A is not TU.</strong>;
    return `${found}, which a TU matrix is allowed to have.`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        {SIZES.map(s => (
          <button key={s.label} onClick={() => newMatrix(s)} aria-pressed={s === size}
            style={{ fontWeight: s === size ? 700 : 400 }}>
            {s.label}
          </button>
        ))}
      </div>

      <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
        <div style={{
          display: 'grid',
          gridTemplateColumns: `auto repeat(${n}, 2.1em)`,
          gridTemplateRows: `2em repeat(${matrix.length}, 2.2em) 1.8em`,
          width: 'max-content',
          margin: '0 auto',
          padding: '0 8px',
        }}>
          {statuses.map((_, j) => {
            const on = picked.includes(j);
            return (
              <button key={j} onClick={() => togglePick(j)} aria-pressed={on}
                aria-label={`Pick column ${j + 1}`}
                style={{
                  ...cellStyle,
                  gridRow: 1,
                  gridColumn: j + 2,
                  margin: '0 2px 4px',
                  padding: 0,
                  borderRadius: 4,
                  border: `2px solid ${on ? PICK : 'var(--border)'}`,
                  background: on ? tint(PICK) : 'transparent',
                  fontSize: '0.75em',
                  fontWeight: on ? 700 : 400,
                }}>
                {j + 1}
              </button>
            );
          })}

          {/* Keep column numbers and marks from showing beside the pinned row buttons. */}
          {[1, matrix.length + 2].map(gridRow => (
            <div key={gridRow} style={{ gridRow, gridColumn: 1, position: 'sticky', left: 0, zIndex: 1, background: 'var(--bg)' }} />
          ))}

          {matrix.map((row, i) => (
            <div key={i} style={{ gridRow: i + 2, gridColumn: 1, display: 'flex', alignItems: 'center', gap: 4, paddingRight: 8, marginRight: 6, position: 'sticky', left: 0, zIndex: 1, background: 'var(--bg)' }}>
              <span style={{ fontSize: '0.75em', color: 'var(--text-muted)', minWidth: '1.2em', textAlign: 'right' }}>{i + 1}</span>
              {([0, 1] as const).map(side => {
                const on = sides[i] === side;
                return (
                  <button key={side} onClick={() => assign(i, side)} aria-pressed={on}
                    aria-label={`Put row ${i + 1} in ${SIDE_NAMES[side]}`}
                    style={{
                      padding: '1px 6px',
                      fontSize: '0.8em',
                      border: `2px solid ${on ? SIDE_COLORS[side] : 'var(--border)'}`,
                      background: on ? tint(SIDE_COLORS[side]) : 'transparent',
                      fontWeight: on ? 700 : 400,
                    }}>
                    {SIDE_NAMES[side]}
                  </button>
                );
              })}
            </div>
          ))}

          {matrix.flatMap((row, i) =>
            row.map((value, j) => {
              const side = sides[i];
              const inSubmatrix = picked.includes(j) && touched.includes(i);
              let background: string | undefined;
              if (value !== 0 && side !== null) background = tint(SIDE_COLORS[side]);
              else if (inSubmatrix) background = tint(PICK);
              return (
                <div key={`${i}-${j}`} style={{
                  ...cellStyle,
                  gridRow: i + 2,
                  gridColumn: j + 2,
                  margin: 1,
                  borderRadius: 4,
                  background,
                  boxShadow: inSubmatrix ? `inset 0 0 0 1.5px ${PICK}` : undefined,
                  border: `2px solid ${value !== 0 && statuses[j] === 'bad' ? BAD : 'transparent'}`,
                  fontWeight: value !== 0 ? 700 : 400,
                  opacity: value === 0 && !inSubmatrix ? 0.35 : 1,
                }}>
                  {value < 0 ? '−1' : value}
                </div>
              );
            })
          )}

          {/* Matrix brackets, laid over the cells. */}
          {(['Left', 'Right'] as const).map(edge => (
            <div key={edge} style={{
              gridRow: `2 / span ${matrix.length}`,
              gridColumn: edge === 'Left' ? 2 : n + 1,
              justifySelf: edge === 'Left' ? 'start' : 'end',
              width: 6,
              margin: `0 ${edge === 'Right' ? -5 : 0}px 0 ${edge === 'Left' ? -5 : 0}px`,
              border: '2px solid currentColor',
              [`border${edge === 'Left' ? 'Right' : 'Left'}`]: 'none',
              pointerEvents: 'none',
            }} />
          ))}

          {statuses.map((status, j) => {
            const { mark, color, label } = STATUS_MARKS[status];
            return (
              <div key={j} title={`Column ${j + 1}: ${label}`} aria-label={`Column ${j + 1}: ${label}`}
                style={{ ...cellStyle, gridRow: matrix.length + 2, gridColumn: j + 2, color, fontWeight: 700 }}>
                {mark}
              </div>
            );
          })}
        </div>
      </div>

      <div aria-live="polite" style={{ fontSize: '0.875em', color: 'var(--text-muted)', textAlign: 'center', minHeight: '6em', maxWidth: 480 }}>
        {/* Once one certificate is complete, the other prompt is beside the point. */}
        {!refuted && <div>{partitionMessage()}</div>}
        {!solved && <div style={{ marginTop: 6 }}>{submatrixMessage()}</div>}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => clear(matrix.length)} disabled={untouched}>Clear</button>
        <button onClick={() => newMatrix(size)}>New matrix</button>
      </div>
    </div>
  );
}
