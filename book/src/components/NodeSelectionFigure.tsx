/**
 * Two copies of the enumeration tree on three binary variables, each node
 * numbered by when depth-first or breadth-first selection takes it from the
 * node list. Static, so it needs no client:* directive.
 */

import { NODE_STYLES } from './graphStyles';

const DEPTH = 3;
const WIDTH = 320;
const TOP = 16;
const LEVEL = 58;
const RADIUS = 13;
const HEIGHT = TOP + LEVEL * DEPTH + 16;

/** A node is the list of values fixed on the way down from the root */
type Path = number[];

const children = (path: Path): Path[] => (path.length < DEPTH ? [[...path, 0], [...path, 1]] : []);

/** Finish everything below the 0-child before starting on the 1-child */
const depthFirst = (path: Path): Path[] => [path, ...children(path).flatMap(depthFirst)];

/** Oldest node first, which goes through the tree one level at a time */
const BREADTH_FIRST: Path[] = [[]];
for (let i = 0; i < BREADTH_FIRST.length; i++) BREADTH_FIRST.push(...children(BREADTH_FIRST[i]));

const TREES = [
  { name: 'Depth-first', order: depthFirst([]) },
  { name: 'Breadth-first', order: BREADTH_FIRST },
];

/** Children split their parent's horizontal slot in half */
function position(path: Path): [number, number] {
  let x = 0;
  let width = WIDTH;
  for (const value of path) {
    width /= 2;
    x += value * width;
  }
  return [x + width / 2, TOP + LEVEL * path.length];
}

function Tree({ name, order }: { name: string; order: Path[] }) {
  return (
    <div style={{ flex: '1 1 260px', maxWidth: WIDTH, textAlign: 'center' }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={`${name} order on a binary tree with three levels of branching. Level by level from the top, left to right, the nodes are numbered ${BREADTH_FIRST.map(path => order.findIndex(other => other.join('') === path.join('')) + 1).join(', ')}.`}
      >
        {order.filter(path => path.length).map(path => {
          const [x1, y1] = position(path.slice(0, -1));
          const [x2, y2] = position(path);
          return <line key={path.join('')} x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={1.2} />;
        })}
        {order.map((path, i) => {
          const [x, y] = position(path);
          const style = NODE_STYLES.plain;
          return (
            <g key={path.join('')}>
              {/* Opaque backing so the edges don't show through */}
              <circle cx={x} cy={y} r={RADIUS} fill="var(--bg)" />
              <circle cx={x} cy={y} r={RADIUS} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw} />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="central" fontSize={13} fill="currentColor">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>
      <div style={{ marginTop: '0.25rem', fontSize: '0.9rem' }}>{name}</div>
    </div>
  );
}

export function NodeSelectionFigure() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '1.5rem' }}>
      {TREES.map(tree => <Tree key={tree.name} {...tree} />)}
    </div>
  );
}
