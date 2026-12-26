/**
 * The enumeration tree on three binary variables, with one subtree faded to
 * show what pruning a node saves. Hovering, tapping or focusing a node
 * describes its subproblem, so it needs a client:* directive.
 */

import { useState } from 'react';
import katex from 'katex';
import { NODE_STYLES } from './graphStyles';

const DEPTH = 3;
const WIDTH = 640;
const LEFT = 40;
const TOP = 16;
const LEVEL = 68;
const RADIUS = 9;
const HEIGHT = TOP + LEVEL * DEPTH + 16;

/** A node is the list of values fixed on the way down from the root */
type Path = number[];

const NODES: Path[] = [[]];
for (let i = 0; i < NODES.length; i++) {
  if (NODES[i].length < DEPTH) NODES.push([...NODES[i], 0], [...NODES[i], 1]);
}

/** Children split their parent's horizontal slot in half */
function position(path: Path): [number, number] {
  let x = LEFT;
  let width = WIDTH - LEFT;
  for (const value of path) {
    width /= 2;
    x += value * width;
  }
  return [x + width / 2, TOP + LEVEL * path.length];
}

/** The node where we prune, x_1 = 1; everything below it is never visited */
const isPruned = (path: Path) => path.length === 1 && path[0] === 1;
const isSkipped = (path: Path) => path.length > 1 && path[0] === 1;

function Tex({ children }: { children: string }) {
  return <span dangerouslySetInnerHTML={{ __html: katex.renderToString(children, { throwOnError: false }) }} />;
}

const variables = (from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => `x_${from + i + 1}`).join(', ');

function describe(path: Path) {
  const free = DEPTH - path.length;
  const kind = path.length === 0 ? 'Root' : free === 0 ? 'Leaf' : 'Internal node';
  const fixed = path.map((value, i) => `x_${i + 1} = ${value}`).join(',\\ ');
  const region = path.length === 0 ? 'X' : `\\{x \\in X : ${fixed}\\}`;
  const status = isPruned(path)
    ? `Pruned: the ${2 ** (free + 1) - 2} nodes below it are never created.`
    : isSkipped(path) ? 'Never created, because the node with x\u2081 = 1 was pruned.' : null;
  return { kind, free, fixed, region, status };
}

function NodePopup({ path }: { path: Path }) {
  const [x, y] = position(path);
  const { kind, free, fixed, region, status } = describe(path);
  const across = (x / WIDTH) * 100;
  const above = path.length === DEPTH;
  return (
    <div style={{
      // Shifting left by the same percentage as the offset keeps the box inside the figure
      position: 'absolute', left: `${across}%`, top: `${((y + (above ? -RADIUS - 6 : RADIUS + 6)) / HEIGHT) * 100}%`,
      transform: `translate(-${across}%, ${above ? '-100%' : '0'})`, zIndex: 10, pointerEvents: 'none',
      width: 'max-content', maxWidth: 'min(300px, 100%)', textAlign: 'left',
      padding: '0.4rem 0.65rem', background: 'var(--bg)', border: '1px solid var(--border)',
      borderRadius: 6, boxShadow: '0 2px 8px rgba(0,0,0,0.2)', fontSize: '0.85rem', lineHeight: 1.5,
    }}>
      <strong>{kind}</strong>
      <div>Fixed: {path.length ? <Tex>{fixed}</Tex> : 'nothing'}</div>
      <div>Free: {free ? <Tex>{variables(path.length, DEPTH)}</Tex> : 'nothing'}</div>
      <div>Feasible region: <Tex>{region}</Tex></div>
      <div>{free ? `Covers ${2 ** free} of the ${2 ** DEPTH} assignments` : <>A single assignment, <Tex>{`x = (${path.join(', ')})`}</Tex></>}</div>
      {status && <div style={{ color: NODE_STYLES.wrong.stroke }}>{status}</div>}
    </div>
  );
}

export function EnumerationTreeFigure() {
  const [active, setActive] = useState<Path | null>(null);

  return (
    <div style={{ width: WIDTH, maxWidth: '100%', margin: '0 auto', position: 'relative' }}>
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      style={{ width: '100%', height: 'auto', display: 'block' }}
      role="group"
      aria-label="A binary tree with three levels of branching, on x1, x2 and x3, ending in eight leaves. The node where x1 equals 1 is marked as pruned, and the six nodes below it are faded."
    >
      {Array.from({ length: DEPTH }, (_, level) => (
        <text key={level} x={4} y={TOP + LEVEL * (level + 0.5) + 5} fontSize={15} fill="currentColor">
          <tspan fontStyle="italic">x</tspan>
          <tspan fontSize={11} dy={3}>{level + 1}</tspan>
        </text>
      ))}
      {NODES.slice(1).map(path => {
        const [x1, y1] = position(path.slice(0, -1));
        const [x2, y2] = position(path);
        const value = path[path.length - 1];
        return (
          <g key={path.join('')} opacity={isSkipped(path) ? 0.3 : 1}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="currentColor" strokeWidth={1.2}
              strokeDasharray={isSkipped(path) ? '4 3' : undefined} />
            <text x={(x1 + x2) / 2 + (value ? 8 : -8)} y={(y1 + y2) / 2} textAnchor={value ? 'start' : 'end'} fontSize={13} fill="currentColor">
              {value}
            </text>
          </g>
        );
      })}
      {NODES.map(path => {
        const [x, y] = position(path);
        const style = isPruned(path) ? NODE_STYLES.wrong : NODE_STYLES.plain;
        return (
          <g key={path.join('')} tabIndex={0} style={{ cursor: 'pointer' }}
            aria-label={`Node with ${path.map((v, i) => `x${i + 1} = ${v}`).join(', ') || 'nothing fixed'}`}
            onMouseEnter={() => setActive(path)} onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(path)} onBlur={() => setActive(null)}>
            {/* Larger invisible target than the drawn node */}
            <circle cx={x} cy={y} r={RADIUS * 2} fill="transparent" />
            {/* Opaque backing so faded nodes still hide the edges behind them */}
            <circle cx={x} cy={y} r={RADIUS} fill="var(--bg)" />
            <circle cx={x} cy={y} r={RADIUS} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw}
              opacity={isSkipped(path) ? 0.3 : 1} />
            {isPruned(path) && <text x={x + RADIUS + 6} y={y - 2} fontSize={13} fill={style.text}>pruned</text>}
          </g>
        );
      })}
    </svg>
    {active && <NodePopup path={active} />}
    </div>
  );
}
