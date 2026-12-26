/**
 * The two combinatorial relaxations of the TSP on one small instance: the
 * assignment relaxation, and the 1-tree. Every solution drawn is computed from
 * the cost matrix by brute force. Static, so no client:*
 * directive is needed.
 */

import { EDGE_STYLES, NODE_STYLES } from './graphStyles';

type Point = [number, number];
type Edge = [number, number];

/** Where the cities are drawn: two clusters */
const CITIES: { name: string; at: Point }[] = [
  { name: 'a', at: [20, 125] },
  { name: 'b', at: [80, 90] },
  { name: 'c', at: [175, 80] },
  { name: 'd', at: [235, 30] },
  { name: 'e', at: [230, 140] },
  { name: 'f', at: [35, 35] },
];
const ALL = CITIES.map((_, i) => i);
/** The city playing the role of r in the 1-tree */
const R = CITIES.findIndex(city => city.name === 'f');

/**
 * The costs, roughly the distances in the drawing divided by 10. They are also
 * printed in the chapter (tab:tspCosts), so change both together.
 */
const COSTS = [
  // a   b   c   d   e   f
  [0, 7, 16, 24, 21, 9],
  [7, 0, 10, 17, 16, 7],
  [16, 10, 0, 8, 8, 15],
  [24, 17, 8, 0, 11, 20],
  [21, 16, 8, 11, 0, 22],
  [9, 7, 15, 20, 22, 0],
];
const RADIUS = 13;

const cost = (i: number, j: number) => COSTS[i][j];
const total = (edges: Edge[]) => edges.reduce((sum, [i, j]) => sum + cost(i, j), 0);
const cheapest = (options: Edge[][]) => options.reduce((best, o) => (total(o) < total(best) ? o : best));

const permutations = (items: number[]): number[][] =>
  items.length === 0 ? [[]] : items.flatMap(x => permutations(items.filter(y => y !== x)).map(rest => [x, ...rest]));

/** The cheapest way to give every city a different successor, never itself */
const ASSIGNMENT = cheapest(permutations(ALL)
  .filter(p => p.every((j, i) => i !== j))
  .map(p => p.map((j, i): Edge => [i, j])));

const TOUR = cheapest(permutations(ALL.filter(i => i !== R)).map(rest => {
  const order = [R, ...rest];
  return order.map((i, k): Edge => [i, order[(k + 1) % order.length]]);
}));

/** A minimum spanning tree on the cities other than r = f, by Kruskal's algorithm */
const TREE = (() => {
  const component = [...ALL];
  const pairs = ALL.flatMap(i => ALL.flatMap((j): Edge[] => (i !== R && j !== R && i < j ? [[i, j]] : [])));
  const chosen: Edge[] = [];
  for (const [i, j] of pairs.sort((e, f) => cost(...e) - cost(...f))) {
    const [from, to] = [component[i], component[j]];
    if (from === to) continue;
    component.forEach((c, k) => { if (c === from) component[k] = to; });
    chosen.push([i, j]);
  }
  return chosen;
})();
/** The two cheapest edges at r */
const AT_R = ALL.filter(i => i !== R).sort((i, j) => cost(R, i) - cost(R, j)).slice(0, 2).map((i): Edge => [R, i]);
const ONE_TREE = [...TREE, ...AT_R];
const degree = (v: number) => ONE_TREE.filter(e => e.includes(v)).length;

const ASSIGNED = EDGE_STYLES.active.stroke;
const SPECIAL = '#ea580c';

function Vertex({ at: [x, y], name, style = NODE_STYLES.plain }: { at: Point; name: string; style?: typeof NODE_STYLES.plain }) {
  return (
    <g>
      <circle cx={x} cy={y} r={RADIUS} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw} />
      <text x={x} y={y + 5} textAnchor="middle" fontSize={15} fontStyle="italic" fill={style.text}>{name}</text>
    </g>
  );
}

/** A line between two points that stops at the rims of the vertices */
function trim([x1, y1]: Point, [x2, y2]: Point, gap = RADIUS) {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [dx, dy] = [((x2 - x1) / length) * gap, ((y2 - y1) / length) * gap];
  return { x1: x1 + dx, y1: y1 + dy, x2: x2 - dx, y2: y2 - dy };
}

function ArrowEdge({ from, to, color }: { from: Point; to: Point; color: string }) {
  const { x1, y1, x2, y2 } = trim(from, to);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  const barb = (turn: number) => `${x2 - 10 * Math.cos(angle + turn)},${y2 - 10 * Math.sin(angle + turn)}`;
  return (
    <g>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={2.5} />
      <polygon points={`${x2},${y2} ${barb(0.45)} ${barb(-0.45)}`} fill={color} />
    </g>
  );
}

function Panel({ title, width, height, label, children }: { title: string; width: number; height: number; label: string; children: React.ReactNode }) {
  return (
    <figure style={{ margin: 0, flex: '1 1 240px', maxWidth: width * 1.2, textAlign: 'center' }}>
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={label}>{children}</svg>
      <div style={{ fontSize: '0.9em' }}>{title}</div>
    </figure>
  );
}

const ROW: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 32, justifyContent: 'center', alignItems: 'flex-end' };

export function AssignmentRelaxationFigure() {
  const left = (i: number): Point => [60, 40 + 38 * i];
  const right = (i: number): Point => [200, 40 + 38 * i];
  return (
    <div style={ROW}>
      <Panel title="Cheapest assignment" width={260} height={250} label="A bipartite graph with a copy of the six cities on each side, with the edges of the cheapest assignment highlighted.">
        <text x={60} y={14} textAnchor="middle" fontSize={13} fill="currentColor">city</text>
        <text x={200} y={14} textAnchor="middle" fontSize={13} fill="currentColor">successor</text>
        {ALL.flatMap(i => ALL.filter(j => j !== i).map(j => (
          <line key={`${i}-${j}`} {...trim(left(i), right(j))} stroke="currentColor" strokeWidth={0.8} opacity={0.18} />
        )))}
        {ASSIGNMENT.map(([i, j]) => <line key={i} {...trim(left(i), right(j))} stroke={ASSIGNED} strokeWidth={2.5} />)}
        {CITIES.map(({ name }, i) => (
          <g key={name}>
            <Vertex at={left(i)} name={name} />
            <Vertex at={right(i)} name={name} />
          </g>
        ))}
      </Panel>
      <Panel title={`The same solution on the map, cost ${total(ASSIGNMENT)}`} width={260} height={170} label="The six cities with an arrow from each to its successor. The arrows form two separate triangles.">
        {ASSIGNMENT.map(([i, j]) => <ArrowEdge key={i} from={CITIES[i].at} to={CITIES[j].at} color={ASSIGNED} />)}
        {CITIES.map(({ name, at }) => <Vertex key={name} name={name} at={at} />)}
      </Panel>
    </div>
  );
}

export function OneTreeFigure() {
  const line = ([i, j]: Edge, color: string) => (
    <line key={`${i}-${j}`} {...trim(CITIES[i].at, CITIES[j].at)} stroke={color} strokeWidth={2.5} />
  );
  return (
    <div style={ROW}>
      <Panel title={`Cheapest 1-tree, cost ${total(ONE_TREE)}`} width={260} height={170} label="The cheapest 1-tree: a spanning tree on the cities other than f, plus two edges at f. Two cities have degree 3 and two have degree 1.">
        {TREE.map(e => line(e, EDGE_STYLES.active.stroke))}
        {AT_R.map(e => line(e, SPECIAL))}
        {CITIES.map(({ name, at }, i) => <Vertex key={name} name={name} at={at} style={degree(i) === 2 ? NODE_STYLES.plain : NODE_STYLES.wrong} />)}
      </Panel>
      <Panel title={`Cheapest tour, cost ${total(TOUR)}`} width={260} height={170} label="The cheapest tour of the same six cities.">
        {TOUR.map(e => line(e, EDGE_STYLES.optimal.stroke))}
        {CITIES.map(({ name, at }) => <Vertex key={name} name={name} at={at} />)}
      </Panel>
    </div>
  );
}
