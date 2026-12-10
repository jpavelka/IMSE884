import { useState, useMemo, useId, useRef, useEffect } from 'react';
import {
  type Node, type Edge,
  RANDOM_POSITIONS, RANDOM_CURVES, makeRandomGraph, toSvg, labelPos, labelSize, computeEdgeGeom,
} from './shortestPathUtils';
import { NODE_STYLES, EDGE_STYLES, DIMMED_OPACITY } from './graphStyles';

interface Props {
  /** Fixed instance. Omit to generate random instances. */
  edges?: Edge[];
  /** Vertex positions for a fixed instance. Defaults to the random-instance layout. */
  nodes?: Node[];
  source?: string;
  target?: string;
  randomMinEdges?: number;
  randomMaxEdges?: number;
  width?: number;
  height?: number;
  nodeRadius?: number;
  labelFontSize?: number;
  edgeWeightFontSize?: number;
}

type Path = { ids: string[]; length: number };

const DEFAULT_NODES: Node[] = Object.entries(RANDOM_POSITIONS).map(([id, p]) => ({ id, ...p }));

function shortestPath(nodes: Node[], edges: Edge[], source: string, target: string): Path | null {
  const dist = new Map(nodes.map(n => [n.id, n.id === source ? 0 : Infinity]));
  const pred = new Map<string, string>();
  const unvisited = new Set(nodes.map(n => n.id));
  while (unvisited.size > 0) {
    const u = [...unvisited].reduce((a, b) => (dist.get(b)! < dist.get(a)! ? b : a));
    unvisited.delete(u);
    for (const e of edges) {
      if (e.from !== u || !unvisited.has(e.to)) continue;
      const d = dist.get(u)! + e.weight;
      if (d < dist.get(e.to)!) {
        dist.set(e.to, d);
        pred.set(e.to, u);
      }
    }
  }
  if (dist.get(target) === Infinity) return null;
  const ids = [target];
  while (ids[0] !== source) ids.unshift(pred.get(ids[0])!);
  return { ids, length: dist.get(target)! };
}

const pathEdgeKeys = (ids: string[]) => new Set(ids.slice(1).map((v, i) => `${ids[i]},${v}`));

export function ShortestPathProblem({
  edges: propEdges,
  nodes: propNodes = DEFAULT_NODES,
  source: propSource = 's',
  target: propTarget = 't',
  randomMinEdges,
  randomMaxEdges,
  width = 520,
  height = 360,
  nodeRadius = 28,
  labelFontSize = 20,
  edgeWeightFontSize = 20,
}: Props) {
  const isRandom = !propEdges;
  const uid = useId().replace(/:/g, '');

  function buildGraph() {
    return isRandom
      ? makeRandomGraph(randomMinEdges, randomMaxEdges)
      : { nodes: propNodes, edges: propEdges!, source: propSource, target: propTarget };
  }

  const [graph, setGraph] = useState(buildGraph);
  const { nodes, edges, source, target } = graph;

  const [path, setPath] = useState<string[]>([source]);
  const [best, setBest] = useState<Path | null>(null);
  const [optimal, setOptimal] = useState<Path | null>(null);
  const [wrong, setWrong] = useState<{ id: string; msg: string; key: number } | null>(null);
  const wrongTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(wrongTimer.current), []);

  const posMap = useMemo(
    () => new Map(nodes.map(n => [n.id, toSvg(n.x, n.y, width, height, nodeRadius + 6)])),
    [nodes, width, height, nodeRadius],
  );
  const edgeGeom = useMemo(
    () => computeEdgeGeom(edges, posMap, nodeRadius, edgeWeightFontSize, RANDOM_CURVES),
    [edges, posMap, nodeRadius, edgeWeightFontSize],
  );

  const weightOf = (from: string, to: string) => edges.find(e => e.from === from && e.to === to)?.weight;
  const end = path[path.length - 1];
  const length = path.slice(1).reduce((sum, v, i) => sum + weightOf(path[i], v)!, 0);
  const complete = end === target;
  const pathKeys = pathEdgeKeys(path);
  const optimalKeys = pathEdgeKeys(optimal?.ids ?? []);
  const isBestCurrent = best !== null && best.ids.join() === path.join();

  function clearWrong() {
    clearTimeout(wrongTimer.current);
    setWrong(null);
  }

  function flashWrong(id: string, msg: string) {
    clearTimeout(wrongTimer.current);
    setWrong(w => ({ id, msg, key: (w?.key ?? 0) + 1 }));
    wrongTimer.current = setTimeout(() => setWrong(null), 2500);
  }

  function clickNode(id: string) {
    if (optimal) return;
    const at = path.indexOf(id);
    if (at >= 0) {
      // Clicking the end of the path removes it; clicking earlier rewinds to there.
      const keep = id === end ? at : at + 1;
      clearWrong();
      setPath(path.slice(0, Math.max(1, keep)));
      return;
    }
    const weight = weightOf(end, id);
    if (weight === undefined) {
      flashWrong(id, `There is no edge from ${end} to ${id}`);
      return;
    }
    clearWrong();
    const next = [...path, id];
    setPath(next);
    if (id === target && (!best || length + weight <= best.length))
      setBest({ ids: next, length: length + weight });
  }

  function reset() {
    clearWrong();
    setPath([source]);
    setBest(null);
    setOptimal(null);
  }

  function restoreBest() {
    clearWrong();
    if (best) setPath(best.ids);
    setOptimal(null);
  }

  function revealOptimal() {
    clearWrong();
    const opt = shortestPath(nodes, edges, source, target);
    // If the player already found a path this short, show the latest one they found.
    setOptimal(opt && best?.length === opt.length ? best : opt);
    setPath([source]);
  }

  function newGraph() {
    const g = buildGraph();
    setGraph(g);
    clearWrong();
    setPath([g.source]);
    setBest(null);
    setOptimal(null);
  }

  function nodeStyle(id: string) {
    if (wrong?.id === id) return NODE_STYLES.wrong;
    if (optimal?.ids.includes(id)) return NODE_STYLES.optimal;
    if (path.includes(id)) return NODE_STYLES.active;
    return NODE_STYLES.plain;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <div style={{ position: 'relative' }}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ display: 'block', maxWidth: '100%', height: 'auto', color: 'var(--text)' }}
        >
          <style>{`
            @keyframes spp-shake {
              0%,100% { transform: translateX(0); }
              20%     { transform: translateX(-4px); }
              40%     { transform: translateX(4px); }
              60%     { transform: translateX(-4px); }
              80%     { transform: translateX(4px); }
            }
            .spp-shake { animation: spp-shake 0.4s ease; }
            @keyframes spp-toast {
              0%, 70% { opacity: 1; }
              100%     { opacity: 0; }
            }
          `}</style>
          <defs>
            {(['plain', 'active', 'optimal'] as const).map(kind => (
              <marker key={kind} id={`spp-${kind}-${uid}`} markerWidth="8" markerHeight="6" refX="8" refY="3" orient="auto">
                <polygon points="0 0, 8 3, 0 6" fill={EDGE_STYLES[kind].stroke} />
              </marker>
            ))}
          </defs>

          {/* Edges */}
          {edgeGeom.map(g => {
            const { x1, y1, x2, y2, mx, my, px, py, curveOffset, edge } = g;
            const { lx, ly } = labelPos(g);
            const { w, h } = labelSize(edge.weight, edgeWeightFontSize);
            const key = `${edge.from},${edge.to}`;
            const kind = optimalKeys.has(key) ? 'optimal' : pathKeys.has(key) ? 'active' : 'plain';
            const { stroke, sw } = EDGE_STYLES[kind];
            const d = curveOffset !== 0
              ? `M ${x1} ${y1} Q ${mx + px * curveOffset} ${my + py * curveOffset} ${x2} ${y2}`
              : `M ${x1} ${y1} L ${x2} ${y2}`;
            return (
              <g key={key}>
                <path d={d} fill="none" stroke={stroke} strokeWidth={sw}
                  markerEnd={`url(#spp-${kind}-${uid})`} />
                <rect x={lx - w / 2} y={ly - h / 2} width={w} height={h} fill="var(--bg)" />
                <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle"
                  fontSize={edgeWeightFontSize} fill={stroke}>
                  {edge.weight}
                </text>
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map(node => {
            const p = posMap.get(node.id)!;
            const { fill, stroke, text, sw } = nodeStyle(node.id);
            const dimmed = optimal !== null && !optimal.ids.includes(node.id) && !path.includes(node.id);
            const isWrong = wrong?.id === node.id;
            return (
              <g
                key={isWrong ? `${wrong!.key}-${node.id}` : node.id}
                className={isWrong ? 'spp-shake' : undefined}
                onClick={() => clickNode(node.id)}
                style={{ cursor: optimal ? 'default' : 'pointer', opacity: dimmed ? DIMMED_OPACITY : 1 }}
              >
                <circle cx={p.x} cy={p.y} r={nodeRadius} fill={fill} stroke={stroke} strokeWidth={sw} />
                <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle"
                  fontSize={labelFontSize} fill={text}
                  style={{ userSelect: 'none', pointerEvents: 'none' }}>
                  {node.id}
                </text>
              </g>
            );
          })}
        </svg>
        {wrong && (
          <div
            key={wrong.key}
            style={{
              position: 'absolute',
              top: '50%', left: '50%',
              transform: 'translate(-50%, -50%)',
              background: 'rgba(15,15,15,0.82)', color: '#fff',
              padding: '8px 18px', borderRadius: '6px',
              fontSize: '0.85em', maxWidth: '80%', textAlign: 'center',
              pointerEvents: 'none',
              animation: 'spp-toast 2.5s ease forwards',
            }}
          >
            {wrong.msg}
          </div>
        )}
      </div>

      {/* Status */}
      <div style={{ fontSize: '0.9em', textAlign: 'center', lineHeight: 1.6 }}>
        <div>
          {'Path length: '}
          <strong>{length}</strong>
          <span style={{ color: 'var(--text-muted)', marginLeft: '8px' }}>
            {complete ? `reached ${target}` : `not yet at ${target}`}
          </span>
        </div>
        {best && (
          <div style={{ color: 'var(--text-muted)' }}>
            {'Best found: '}
            <strong style={{ color: 'var(--text)' }}>{best.length}</strong>
          </div>
        )}
        {optimal && (
          <div style={{ color: '#16a34a', fontWeight: 600 }}>
            {'Optimal: '}
            {optimal.length}
            {best?.length === optimal.length ? ' — you found it!' : ''}
          </div>
        )}
      </div>

      {/* Buttons */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={reset}>
          Reset
        </button>
        <button onClick={restoreBest} disabled={!best || isBestCurrent}>
          Restore best ({best?.length ?? '–'})
        </button>
        <button onClick={revealOptimal}>
          Reveal optimal
        </button>
        {isRandom && (
          <button onClick={newGraph}>
            New graph
          </button>
        )}
      </div>
    </div>
  );
}
