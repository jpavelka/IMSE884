import { useEffect, useMemo, useRef, useState } from 'react';
import {
  type UEdge, computeEdgeGeom, edgeKey, labelPos, labelSize, makeRandomGraph, toSvg,
} from './primAlgoUtils';
import { EDGE_STYLES, NODE_STYLES } from './graphStyles';

const WIDTH = 520;
const HEIGHT = 340;
const RADIUS = 22;
const FONT = 14;

/** Colors telling the trees of the forest apart. Six vertices make at most three. */
const TREE_COLORS = [
  { fill: '#dbeafe', stroke: '#2563eb', text: '#1e3a8a' },
  { fill: '#fef3c7', stroke: '#d97706', text: '#78350f' },
  { fill: '#f3e8ff', stroke: '#9333ea', text: '#581c87' },
];

/** An edge that has been considered, and whether it joined the forest. */
type Decision = { edge: UEdge; added: boolean };

const keyOf = (e: UEdge) => edgeKey(e.u, e.v);
const name = (e: UEdge) => `(${e.u}, ${e.v})`;

/** The vertex sets of the trees of the forest, in order of their first vertex. */
function components(ids: string[], forest: UEdge[]) {
  let trees = ids.map(id => [id]);
  for (const { u, v } of forest) {
    const a = trees.find(t => t.includes(u))!;
    const b = trees.find(t => t.includes(v))!;
    if (a === b) continue;
    trees = [...trees.filter(t => t !== a && t !== b), [...a, ...b].sort()];
  }
  return trees.sort((a, b) => a[0].localeCompare(b[0]));
}

const newGraphData = () => {
  const { nodes, edges } = makeRandomGraph();
  // Cheapest first, ties broken alphabetically.
  return { nodes, edges: [...edges].sort((a, b) => a.weight - b.weight || keyOf(a).localeCompare(keyOf(b))) };
};

export function KruskalAlgo() {
  const [graph, setGraph] = useState(newGraphData);
  /** One entry per click or press of Next, so that Prev undoes exactly one. */
  const [history, setHistory] = useState<Decision[][]>([]);
  const [toast, setToast] = useState<{ msg: string; key: number } | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const { nodes, edges } = graph;
  const geometry = useMemo(() => {
    const positions = new Map(nodes.map(n => [n.id, toSvg(n.x, n.y, WIDTH, HEIGHT, RADIUS + 6)]));
    return { positions, edgeGeom: computeEdgeGeom(edges, positions, RADIUS, FONT) };
  }, [nodes, edges]);

  const decisions = history.flat();
  const status = new Map(decisions.map(d => [keyOf(d.edge), d.added]));
  const forest = decisions.filter(d => d.added).map(d => d.edge);
  const trees = components(nodes.map(n => n.id), forest);
  const done = forest.length === nodes.length - 1;
  const total = forest.reduce((sum, e) => sum + e.weight, 0);
  const last = history.at(-1)?.at(-1);

  const treeOf = (id: string) => trees.find(t => t.includes(id))!;
  const closesCycle = (e: UEdge) => treeOf(e.u) === treeOf(e.v);
  const undecided = edges.filter(e => !status.has(keyOf(e)));

  function clearFlash() {
    clearTimeout(timer.current);
    setToast(null);
    setWrong(null);
  }

  function reject(edge: UEdge, msg: string) {
    clearTimeout(timer.current);
    setWrong(keyOf(edge));
    setToast(t => ({ msg, key: (t?.key ?? 0) + 1 }));
    timer.current = setTimeout(clearFlash, 2800);
  }

  function choose(edge: UEdge) {
    if (done || status.get(keyOf(edge))) return;
    if (closesCycle(edge)) return reject(edge, `${name(edge)} would create a cycle`);
    const cheaper = undecided.filter(e => e.weight < edge.weight);
    if (cheaper.some(e => !closesCycle(e))) {
      return reject(edge, `A cheaper edge than ${name(edge)} can still be added`);
    }
    clearFlash();
    // Every cheaper edge closes a cycle, so the algorithm has passed over it.
    setHistory([...history, [...cheaper.map(e => ({ edge: e, added: false })), { edge, added: true }]]);
  }

  function next() {
    const edge = undecided[0];
    clearFlash();
    setHistory([...history, [{ edge, added: !closesCycle(edge) }]]);
  }

  function reset() {
    clearFlash();
    setHistory([]);
  }

  function edgeVisual(e: UEdge) {
    const k = keyOf(e);
    if (wrong === k) return { ...EDGE_STYLES.wrong, opacity: 1, dash: undefined };
    if (status.get(k)) return { ...(done ? EDGE_STYLES.optimal : EDGE_STYLES.active), opacity: 1, dash: undefined };
    if (status.has(k)) return { ...EDGE_STYLES.plain, opacity: 0.25, dash: '5 5' };
    return { ...EDGE_STYLES.plain, opacity: done ? 0.25 : 1, dash: undefined };
  }

  function nodeVisual(id: string) {
    if (done) return NODE_STYLES.optimal;
    const big = trees.filter(t => t.length > 1);
    const i = big.indexOf(treeOf(id));
    return i < 0 ? NODE_STYLES.plain : { ...TREE_COLORS[i], sw: 2 };
  }

  function message() {
    if (done) return `Minimum spanning tree complete! Total weight: ${total}.`;
    if (!last) return 'Click the edge that Kruskal’s algorithm adds first, or press Next to step through the edges.';
    return last.added
      ? `Added ${name(last.edge)}, of weight ${last.edge.weight}.`
      : `Skipped ${name(last.edge)}: its ends are already in the same tree, so it would create a cycle.`;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <button onClick={() => { reset(); setGraph(newGraphData()); }}>New graph</button>

      <div style={{ position: 'relative', maxWidth: '100%' }}>
        <svg width={WIDTH} height={HEIGHT} viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={{ display: 'block', maxWidth: '100%', height: 'auto', color: 'var(--text)' }}>
          {geometry.edgeGeom.map(g => {
            const { x1, y1, x2, y2, mx, my, px, py, curveOffset, edge } = g;
            const d = `M ${x1} ${y1} Q ${mx + px * curveOffset} ${my + py * curveOffset} ${x2} ${y2}`;
            const vis = edgeVisual(edge);
            return (
              <g key={keyOf(edge)} onClick={() => choose(edge)} opacity={vis.opacity}
                style={{ cursor: done || status.get(keyOf(edge)) ? 'default' : 'pointer' }}>
                <path d={d} fill="none" stroke="transparent" strokeWidth={14} />
                <path d={d} fill="none" stroke={vis.stroke} strokeWidth={vis.sw} strokeDasharray={vis.dash} />
              </g>
            );
          })}

          {nodes.map(({ id }) => {
            const { x, y } = geometry.positions.get(id)!;
            const vis = nodeVisual(id);
            return (
              <g key={id}>
                <circle cx={x} cy={y} r={RADIUS} fill={vis.fill} stroke={vis.stroke} strokeWidth={vis.sw} />
                <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={18} fill={vis.text}
                  style={{ userSelect: 'none' }}>{id}</text>
              </g>
            );
          })}

          {geometry.edgeGeom.map(g => {
            const { lx, ly } = labelPos(g);
            const { w, h } = labelSize(g.edge.weight, FONT);
            const vis = edgeVisual(g.edge);
            return (
              <g key={keyOf(g.edge)} style={{ pointerEvents: 'none' }}>
                <rect x={lx - w / 2} y={ly - h / 2} width={w} height={h} fill="var(--bg)" />
                <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize={FONT}
                  fill={vis.stroke} opacity={vis.opacity} style={{ userSelect: 'none' }}>{g.edge.weight}</text>
              </g>
            );
          })}
        </svg>

        {toast && (
          <div key={toast.key} role="status" style={{
            position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
            background: 'rgba(15,15,15,0.82)', color: '#fff', padding: '8px 18px', borderRadius: 6,
            fontSize: '0.85em', width: 'max-content', maxWidth: '80%', textAlign: 'center', pointerEvents: 'none',
          }}>
            {toast.msg}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => { clearFlash(); setHistory(history.slice(0, -1)); }} disabled={history.length === 0}>← Prev</button>
        <button onClick={reset} disabled={history.length === 0}>Reset</button>
        <button onClick={next} disabled={done}>Next →</button>
      </div>

      <div aria-live="polite" style={{
        fontSize: '0.9em', textAlign: 'center', maxWidth: WIDTH, minHeight: '3em',
        color: done ? '#16a34a' : 'var(--text-muted)', fontWeight: done ? 600 : 400,
      }}>
        {message()}
      </div>

      <div style={{ fontSize: '0.82em', textAlign: 'center' }}>
        Trees: {trees.map(t => `{${t.join(', ')}}`).join(' ')}
      </div>

      {/* The edges in the order the algorithm considers them. */}
      <ol aria-label="Edges from cheapest to most expensive" style={{
        display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 6,
        listStyle: 'none', margin: 0, padding: 0, maxWidth: WIDTH, fontSize: '0.8em',
      }}>
        {edges.map(e => {
          const added = status.get(keyOf(e));
          return (
            <li key={keyOf(e)} style={{
              margin: 0, padding: '2px 6px', borderRadius: 4, whiteSpace: 'nowrap',
              border: `1px solid ${added ? (done ? '#16a34a' : '#2563eb') : 'var(--border)'}`,
              color: added ? (done ? '#16a34a' : '#2563eb') : 'inherit',
              fontWeight: added ? 700 : 400,
              textDecoration: added === false ? 'line-through' : undefined,
              opacity: added === false ? 0.5 : 1,
            }}>
              {e.u}{e.v}: {e.weight}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
