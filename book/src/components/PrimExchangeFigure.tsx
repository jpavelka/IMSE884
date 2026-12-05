import React from 'react';
import { EDGE_STYLES, NODE_STYLES } from './graphStyles';

// Static two-panel picture of the exchange argument in the correctness proof of
// Prim's algorithm: M with e added (left), then M' (right).

const NODES = {
  r: { x: 70,  y: 70 },
  a: { x: 50,  y: 135 },
  u: { x: 90,  y: 200 },
  x: { x: 220, y: 70 },
  w: { x: 250, y: 135 },
  v: { x: 210, y: 200 },
};

type NodeId = keyof typeof NODES;

const IN_U: NodeId[] = ['r', 'a', 'u'];
const TREE_EDGES: [NodeId, NodeId][] = [['r', 'a'], ['a', 'u']];
const OTHER_EDGES: [NodeId, NodeId][] = [['x', 'w'], ['w', 'v']];
// The path in M from v to u, which closes into the cycle C once e is added.
const PATH_IN_M: NodeId[] = ['v', 'w', 'x', 'r', 'a', 'u'];

const MATH_FONT = "KaTeX_Math, Georgia, 'Times New Roman', serif";

function Edge({ from, to, ...props }: { from: NodeId; to: NodeId } & React.SVGProps<SVGLineElement>) {
  return <line x1={NODES[from].x} y1={NODES[from].y} x2={NODES[to].x} y2={NODES[to].y} {...props} />;
}

function Label({ x, y, fill = 'currentColor', children }: { x: number; y: number; fill?: string; children: React.ReactNode }) {
  return (
    <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={18}
      fontStyle="italic" fontFamily={MATH_FONT} fill={fill}>
      {children}
    </text>
  );
}

function Panel({ swapped }: { swapped: boolean }) {
  const e = EDGE_STYLES.optimal;
  const ePrime = EDGE_STYLES.wrong;
  const tree = EDGE_STYLES.active;

  return (
    <svg viewBox="0 0 300 280" role="img"
      aria-label={swapped
        ? "The spanning tree M prime: e prime has been removed and e added."
        : "The spanning tree M with e added, forming a cycle that crosses between U and the other vertices through both e and e prime."}
      style={{ flex: '1 1 260px', maxWidth: 360, height: 'auto', color: 'var(--text)' }}>
      {/* The set U */}
      <rect x={15} y={30} width={115} height={210} rx={30}
        fill={tree.stroke} fillOpacity={0.08} stroke={tree.stroke} strokeOpacity={0.5} />
      <Label x={72} y={16}>U</Label>
      <Label x={228} y={16}>V ∖ U</Label>

      {/* Highlight only the part of C that is in M, so e stands apart */}
      {!swapped && (
        <polyline points={PATH_IN_M.map(id => `${NODES[id].x},${NODES[id].y}`).join(' ')}
          fill="none" stroke="#f59e0b" strokeOpacity={0.4} strokeWidth={12} strokeLinejoin="round" strokeLinecap="round" />
      )}

      {TREE_EDGES.map(([from, to]) => (
        <Edge key={from + to} from={from} to={to} stroke={tree.stroke} strokeWidth={tree.sw + 1} />
      ))}
      {OTHER_EDGES.map(([from, to]) => (
        <Edge key={from + to} from={from} to={to} stroke="currentColor" strokeWidth={1.5} />
      ))}

      <Edge from="r" to="x" stroke={ePrime.stroke} strokeWidth={swapped ? 1.5 : ePrime.sw}
        strokeDasharray={swapped ? '6 5' : undefined} strokeOpacity={swapped ? 0.35 : 1} />
      {!swapped && <Label x={145} y={55} fill={ePrime.stroke}>e′</Label>}

      <Edge from="u" to="v" stroke={e.stroke} strokeWidth={e.sw}
        strokeDasharray={swapped ? undefined : '6 5'} />
      <Label x={150} y={216} fill={e.stroke}>e</Label>

      {(Object.keys(NODES) as NodeId[]).map(id => {
        const style = IN_U.includes(id) ? NODE_STYLES.active : NODE_STYLES.plain;
        return (
          <g key={id}>
            <circle cx={NODES[id].x} cy={NODES[id].y} r={14}
              fill={style.fill} stroke={style.stroke} strokeWidth={style.sw} />
            <Label x={NODES[id].x} y={NODES[id].y} fill={style.text}>{id}</Label>
          </g>
        );
      })}

      <text x={150} y={265} textAnchor="middle" fontSize={15} fill="currentColor">
        {swapped ? (
          <>The new tree <tspan fontStyle="italic" fontFamily={MATH_FONT}>M′</tspan></>
        ) : (
          <>
            <tspan fontStyle="italic" fontFamily={MATH_FONT}>M</tspan> plus{' '}
            <tspan fontStyle="italic" fontFamily={MATH_FONT}>e</tspan>
          </>
        )}
      </text>
    </svg>
  );
}

export function PrimExchangeFigure() {
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 24, width: 744, maxWidth: '100%' }}>
      <Panel swapped={false} />
      <Panel swapped />
    </div>
  );
}
