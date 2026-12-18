import { useState } from 'react';
import katex from 'katex';

type Matrix = number[][];
type Stage = 'entry' | 'delete' | 'minor' | 'term';
type Step = { kind: 'start' } | { kind: 'total' } | { kind: Stage; col: number };

const INITIAL: Matrix = [
  [2, 1, 3],
  [4, 0, 1],
  [1, 5, 2],
];

const STEPS: Step[] = [
  { kind: 'start' },
  ...[0, 1, 2].flatMap(col =>
    (['entry', 'delete', 'minor', 'term'] as const).map(kind => ({ kind, col }))
  ),
  { kind: 'total' },
];

const AMBER = '#d97706';
const BLUE = '#2563eb';
const PURPLE = '#9333ea';

function randomMatrix(): Matrix {
  return Array.from({ length: 3 }, () =>
    Array.from({ length: 3 }, () => Math.floor(Math.random() * 6))
  );
}

/** Entries of A_{1,col+1}, in reading order [a, b, c, d]. */
function minorEntries(m: Matrix, col: number): number[] {
  return m.slice(1).flatMap(row => row.filter((_, j) => j !== col));
}

function minorDet(m: Matrix, col: number): number {
  const [a, b, c, d] = minorEntries(m, col);
  return a * d - b * c;
}

function term(m: Matrix, col: number): number {
  return (col % 2 === 0 ? 1 : -1) * m[0][col] * minorDet(m, col);
}

const paren = (x: number) => (x < 0 ? `(${x})` : `${x}`);
const color = (c: string, tex: string | number) => `{\\color{${c}}${tex}}`;

function Tex({ tex }: { tex: string }) {
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(tex, { throwOnError: false }) }} />;
}

interface CellLook {
  color?: string;
  faded?: boolean;
}

/** A matrix drawn as a grid between two brackets, so single cells can be highlighted. */
function MatrixGrid({ rows, look }: { rows: number[][]; look: (i: number, j: number) => CellLook }) {
  const bracket = (side: 'Left' | 'Right') => (
    <div style={{
      width: 8,
      border: '2px solid currentColor',
      [`border${side === 'Left' ? 'Right' : 'Left'}`]: 'none',
    }} />
  );
  return (
    <div style={{ display: 'inline-flex', alignItems: 'stretch', gap: 4 }}>
      {bracket('Left')}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${rows[0].length}, 2.6em)`, gap: 4, padding: '4px 0' }}>
        {rows.flatMap((row, i) =>
          row.map((value, j) => {
            const { color: c, faded } = look(i, j);
            return (
              <div key={`${i}-${j}`} style={{
                height: '2.4em',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: 4,
                border: `2px solid ${c ?? 'transparent'}`,
                background: c ? `color-mix(in srgb, ${c} 14%, transparent)` : undefined,
                fontWeight: c ? 700 : 400,
                opacity: faded ? 0.3 : 1,
                textDecoration: faded ? 'line-through' : undefined,
              }}>
                {value}
              </div>
            );
          })
        )}
      </div>
      {bracket('Right')}
    </div>
  );
}

export function DeterminantWalkthrough() {
  const [matrix, setMatrix] = useState<Matrix>(INITIAL);
  const [index, setIndex] = useState(0);

  const step = STEPS[index];
  const col = 'col' in step ? step.col : null;
  const showMinor = step.kind === 'delete' || step.kind === 'minor' || step.kind === 'term';

  function look(i: number, j: number): CellLook {
    if (col === null) return {};
    if (i === 0 && j === col) return { color: AMBER };
    if (step.kind === 'entry') return {};
    if (i === 0 || j === col) return { faded: true };
    return { color: BLUE };
  }

  /** While the 2×2 determinant is being computed, color its two diagonals. */
  function minorLook(i: number, j: number): CellLook {
    if (step.kind !== 'minor') return { color: BLUE };
    return { color: i === j ? BLUE : PURPLE };
  }

  // Terms of the sum that are finished at this step.
  const done = step.kind === 'total' ? 3 : col === null ? 0 : step.kind === 'term' ? col + 1 : col;

  function explanation() {
    if (step.kind === 'start') {
      return <p>Expand along the first row: each of its three entries contributes one term. Press <strong>Next</strong> to begin.</p>;
    }
    if (step.kind === 'total') {
      const total = term(matrix, 0) + term(matrix, 1) + term(matrix, 2);
      return (
        <>
          <p>Add the three terms.</p>
          <Tex tex={`\\det A = ${[0, 1, 2].map(j => paren(term(matrix, j))).join(' + ')} = ${total}`} />
          {total === 0 && <p>The determinant is zero, so this matrix is singular.</p>}
        </>
      );
    }

    const j = step.col;
    const n = j + 1;
    const entry = matrix[0][j];
    const sign = j % 2 === 0 ? '+1' : '-1';
    const [a, b, c, d] = minorEntries(matrix, j);
    const det = minorDet(matrix, j);

    switch (step.kind) {
      case 'entry':
        return (
          <>
            <p>Take the entry in row 1, column {n}. Its sign depends on its position.</p>
            <Tex tex={`a_{1${n}} = ${color(AMBER, entry)}, \\qquad (-1)^{1+${n}} = ${sign}`} />
          </>
        );
      case 'delete':
        return (
          <>
            <p>Delete row 1 and column {n}, the row and column of that entry. What remains is <Tex tex={`A_{1${n}}`} />.</p>
          </>
        );
      case 'minor':
        return (
          <>
            <p>Take the determinant of what remains. For a 2×2 matrix, the definition gives one diagonal product minus the other.</p>
            <Tex tex={`\\det A_{1${n}} = ${color(BLUE, `(${a})(${d})`)} - ${color(PURPLE, `(${b})(${c})`)} = ${det}`} />
          </>
        );
      case 'term':
        return (
          <>
            <p>Multiply the sign, the entry and the determinant of the remainder.</p>
            <Tex tex={`(${sign}) \\cdot ${color(AMBER, entry)} \\cdot ${color(BLUE, paren(det))} = ${term(matrix, j)}`} />
          </>
        );
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <button onClick={() => { setMatrix(randomMatrix()); setIndex(0); }}>New matrix</button>

      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: '12px 40px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Tex tex="A =" />
          <MatrixGrid rows={matrix} look={look} />
        </div>
        {/* Kept in the layout when hidden so the figure doesn't jump between steps. */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, visibility: showMinor ? 'visible' : 'hidden' }}>
          <Tex tex={`A_{1${(col ?? 0) + 1}} =`} />
          <MatrixGrid rows={matrix.slice(1).map(row => row.filter((_, j) => j !== (col ?? 0)))} look={minorLook} />
        </div>
      </div>

      <div aria-live="polite" style={{ textAlign: 'center', minHeight: '7.5em', maxWidth: 520 }}>
        {explanation()}
      </div>

      <div style={{ overflowX: 'auto', maxWidth: '100%', color: 'var(--text-muted)', visibility: step.kind === 'total' ? 'hidden' : 'visible' }}>
        <Tex tex={`\\det A = ${[0, 1, 2].map(j => (j < done ? paren(term(matrix, j)) : '\\square')).join(' + ')}`} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button onClick={() => setIndex(i => i - 1)} disabled={index === 0}>← Prev</button>
        <span style={{ fontSize: '0.82em', color: 'var(--text-muted)' }}>{index + 1} / {STEPS.length}</span>
        {index < STEPS.length - 1
          ? <button onClick={() => setIndex(i => i + 1)}>Next →</button>
          : <button onClick={() => setIndex(0)}>Restart</button>}
      </div>
    </div>
  );
}
