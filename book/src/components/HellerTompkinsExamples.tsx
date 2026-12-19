/**
 * Static companion to HellerTompkinsPuzzle: a TU matrix with its row partition,
 * and a matrix that differs in one entry, with the cycle that stops it being TU.
 */

const A = [
  [1, 0, 1, 0, 0],
  [1, 0, 0, -1, 0],
  [0, -1, 0, 0, 1],
  [0, -1, -1, -1, 0],
];

/** A with the entry in row 4, column 4 negated. */
const B = A.map((row, i) => row.map((value, j) => (i === 3 && j === 3 ? -value : value)));

/** The set, M₁ or M₂, of each row of A. */
const SIDES = [0, 1, 1, 0];
const SIDE_NAMES = ['M₁', 'M₂'];
const SIDE_COLORS = ['#2563eb', '#d97706'];
const PICK = '#9333ea';

/** The nonzero entries of B's bad submatrix as [row, column], in order around the cycle. */
const CYCLE = [[0, 0], [1, 0], [1, 3], [3, 3], [3, 2], [0, 2]];

const CELL = 36;
const LEFT = 62;
const TOP = 24;
const WIDTH = LEFT + A[0].length * CELL + 8;
const HEIGHT = TOP + A.length * CELL + 4;

const x = (j: number) => LEFT + (j + 0.5) * CELL;
const y = (i: number) => TOP + (i + 0.5) * CELL;
const tint = (c: string) => `color-mix(in srgb, ${c} 18%, var(--bg))`;

interface Props {
  name: string;
  matrix: number[][];
  /** The highlight color of a nonzero entry, if it has one. */
  highlight: (i: number, j: number) => string | undefined;
  /** The set each row belongs to, if the matrix comes with a partition. */
  sides?: number[];
  cycle?: number[][];
  label: string;
}

function Matrix({ name, matrix, highlight, sides, cycle, label }: Props) {
  const right = LEFT + matrix[0].length * CELL;
  const bottom = TOP + matrix.length * CELL;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
      <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={label}
        style={{ maxWidth: '100%', height: 'auto', color: 'var(--text)' }}>
        {cycle && (
          <polygon points={cycle.map(([i, j]) => `${x(j)},${y(i)}`).join(' ')}
            fill="none" stroke={PICK} strokeWidth={2} />
        )}

        {matrix[0].map((_, j) => (
          <text key={j} x={x(j)} y={TOP - 10} textAnchor="middle" fontSize={11} fill="var(--text-muted)">{j + 1}</text>
        ))}

        {matrix.map((row, i) => (
          <g key={i}>
            <text x={LEFT - 44} y={y(i)} textAnchor="end" dominantBaseline="central" fontSize={11} fill="var(--text-muted)">
              {i + 1}
            </text>
            {sides && (
              <text x={LEFT - 14} y={y(i)} textAnchor="end" dominantBaseline="central"
                fontSize={14} fontWeight={700} fill={SIDE_COLORS[sides[i]]}>
                {SIDE_NAMES[sides[i]]}
              </text>
            )}
            {row.map((value, j) => {
              const fill = value === 0 ? undefined : highlight(i, j);
              return (
                <g key={j}>
                  {fill && (
                    <rect x={x(j) - 14} y={y(i) - 14} width={28} height={28} rx={5}
                      style={{ fill: tint(fill), stroke: fill }} strokeWidth={1.5} />
                  )}
                  {/* The halo around a bare entry breaks the cycle's line where it passes behind. */}
                  <text x={x(j)} y={y(i)} textAnchor="middle" dominantBaseline="central"
                    fontSize={15} fontWeight={value === 0 ? 400 : 700} fill="currentColor"
                    fillOpacity={value === 0 ? 0.35 : 1}
                    style={{ paintOrder: 'stroke', stroke: fill ? 'none' : 'var(--bg)', strokeWidth: 6 }}>
                    {value < 0 ? '−1' : value}
                  </text>
                </g>
              );
            })}
          </g>
        ))}

        {/* Brackets */}
        <path d={`M ${LEFT} ${TOP} h -6 V ${bottom} h 6 M ${right} ${TOP} h 6 V ${bottom} h -6`}
          fill="none" stroke="currentColor" strokeWidth={1.5} />
      </svg>
      <span style={{ fontWeight: 700 }}>{name}</span>
    </div>
  );
}

export function HellerTompkinsExamples() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '16px 40px' }}>
      <Matrix
        name="A is TU"
        matrix={A}
        label="A four by five matrix, with its rows split into the two sets M1 and M2."
        highlight={i => SIDE_COLORS[SIDES[i]]}
        sides={SIDES}
      />
      <Matrix
        name="B is not TU"
        matrix={B}
        label="The same matrix with one entry negated, with a cycle through six nonzero entries highlighted."
        highlight={(i, j) => (CYCLE.some(([r, c]) => r === i && c === j) ? PICK : undefined)}
        cycle={CYCLE}
      />
    </div>
  );
}
