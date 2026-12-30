/**
 * Run branch and bound by hand on the independent set instance of chapter 1:
 * choose which node to solve and which vertex to branch on. The left drawing
 * shows the selected node's LP solution, the right one the enumeration tree.
 */

import { useState } from 'react';
import { NODE_STYLES, DIMMED_OPACITY } from './graphStyles';
import {
  VERTICES, EDGES, STARTS, start, solve, branch, isFinished, globalBound, setName,
  type Search, type TreeNode,
} from './indSetBnB';

// Blue for the best solution and a dashed outline for anything still to be done,
// so that no state depends on telling red from green.
const BEST = { ...NODE_STYLES.active, sw: 3 };
const PENDING = { ...NODE_STYLES.plain, sw: 2 };
const DASH = '4 3';

const SIZE = 300;
const CENTER = SIZE / 2;
const RADIUS = 23;
const RING = 96;

const POSITIONS = Object.fromEntries(VERTICES.map((v, i) => {
  const angle = (2 * Math.PI * i) / VERTICES.length - Math.PI / 2;
  return [v.id, { cos: Math.cos(angle), sin: Math.sin(angle), x: CENTER + RING * Math.cos(angle), y: CENTER + RING * Math.sin(angle) }];
}));

const SLOT = 72;
const LEVEL = 82;
const TREE_R = 16;

/** Leaves take consecutive slots and each parent sits midway between its children. */
function layout(nodes: TreeNode[]) {
  const at: { x: number; y: number }[] = [];
  let leaves = 0;
  let depth = 0;
  function place(id: number, level: number): number {
    depth = Math.max(depth, level);
    const { children } = nodes[id];
    const x = children
      ? (place(children[0], level + 1) + place(children[1], level + 1)) / 2
      : SLOT * (leaves++ + 0.5);
    at[id] = { x, y: 24 + LEVEL * level };
    return x;
  }
  place(0, 0);
  const width = Math.max(SLOT * leaves, 3 * SLOT);
  const shift = (width - SLOT * leaves) / 2;
  return { at: at.map(p => ({ x: p.x + shift, y: p.y })), width, height: LEVEL * depth + 70 };
}

const onKey = (action: () => void) => (e: React.KeyboardEvent) => {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    action();
  }
};

function Instance({ node, onBranch }: { node: TreeNode; onBranch: (v: string) => void }) {
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} style={{ width: SIZE, maxWidth: '100%', height: 'auto' }}
      role="group" aria-label="The graph, with the selected node's LP solution">
      {EDGES.map(([u, v]) => (
        <line key={u + v} x1={POSITIONS[u].x} y1={POSITIONS[u].y} x2={POSITIONS[v].x} y2={POSITIONS[v].y}
          stroke="currentColor" strokeWidth={1.5} />
      ))}
      {VERTICES.map(({ id, weight }) => {
        const p = POSITIONS[id];
        const x = node.lp?.x[id];
        const fixed = id in node.fix;
        const canBranch = node.status === 'open' && x === 0.5;
        const style = x === 1 ? BEST : canBranch ? PENDING : NODE_STYLES.plain;
        const shown = x === undefined ? (fixed ? String(node.fix[id]) : '') : x === 0.5 ? '½' : String(x);
        return (
          <g key={id}
            {...(canBranch ? {
              onClick: () => onBranch(id), onKeyDown: onKey(() => onBranch(id)),
              role: 'button', tabIndex: 0, 'aria-label': `Branch on ${id}`, style: { cursor: 'pointer' },
            } : {})}>
            {/* Opaque backing so edges don't show through a dimmed vertex. */}
            <circle cx={p.x} cy={p.y} r={RADIUS} fill="var(--bg)" />
            <g opacity={x === 0 ? DIMMED_OPACITY : 1}>
              <circle cx={p.x} cy={p.y} r={RADIUS} fill={style.fill} stroke={style.stroke}
                strokeWidth={fixed ? 4 : style.sw} strokeDasharray={canBranch ? DASH : undefined} />
              <text x={p.x} y={p.y - 5} textAnchor="middle" dominantBaseline="middle" fontSize={17}
                fill={style.text} style={{ userSelect: 'none' }}>{id}</text>
              <text x={p.x} y={p.y + 11} textAnchor="middle" dominantBaseline="middle" fontSize={11}
                fill={style.text} style={{ userSelect: 'none' }}>{weight}</text>
            </g>
            <text x={p.x + 38 * p.cos} y={p.y + 38 * p.sin} textAnchor="middle" dominantBaseline="middle"
              fontSize={14} fontWeight={fixed ? 700 : 400} fill="currentColor">{shown}</text>
          </g>
        );
      })}
    </svg>
  );
}

const STATUS_NAMES = {
  unsolved: 'not yet solved',
  open: 'waiting to be branched on',
  branched: 'branched',
  bound: 'pruned by bound',
  optimality: 'pruned by optimality',
};

function Tree({ search, onSelect }: { search: Search; onSelect: (id: number) => void }) {
  const { nodes, incumbent, selected } = search;
  const { at, width, height } = layout(nodes);
  return (
    <div style={{ overflowX: 'auto', maxWidth: '100%' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', margin: '0 auto' }} role="group" aria-label="The enumeration tree">
        {nodes.slice(1).map(n => {
          const from = at[n.parent!];
          const to = at[n.id];
          const vertex = nodes[n.parent!].branchedOn!;
          const x = (from.x + to.x) / 2;
          const y = (from.y + to.y) / 2;
          return (
            <g key={n.id}>
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" strokeWidth={1.2} />
              <rect x={x - 19} y={y - 9} width={38} height={18} fill="var(--bg)" />
              <text x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize={12} fill="currentColor">
                <tspan fontStyle="italic">x</tspan>
                <tspan fontStyle="italic" fontSize={9} dy={3}>{vertex}</tspan>
                <tspan dy={-3}>={n.fix[vertex]}</tspan>
              </text>
            </g>
          );
        })}
        {nodes.map(n => {
          const p = at[n.id];
          const pending = n.status === 'open' || n.status === 'unsolved';
          const style = incumbent?.node === n.id ? BEST
            : pending ? PENDING
            : n.status === 'bound' || n.status === 'optimality' ? NODE_STYLES.wrong
            : NODE_STYLES.plain;
          const under = n.lp ? String(n.lp.value) : `≤ ${n.bound}`;
          return (
            <g key={n.id} role="button" tabIndex={0} style={{ cursor: 'pointer' }}
              aria-label={`Node ${n.order ?? ''}, ${STATUS_NAMES[n.status]}, ${under}`}
              onClick={() => onSelect(n.id)} onKeyDown={onKey(() => onSelect(n.id))}>
              {n.id === selected && (
                <circle cx={p.x} cy={p.y} r={TREE_R + 4} fill="none" stroke="currentColor" strokeWidth={1} />
              )}
              <circle cx={p.x} cy={p.y} r={TREE_R} fill="var(--bg)" />
              <circle cx={p.x} cy={p.y} r={TREE_R} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw}
                strokeDasharray={pending ? DASH : undefined} />
              <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="middle" fontSize={14}
                fill={style.text} style={{ userSelect: 'none' }}>
                {n.order ?? (n.status === 'unsolved' ? '?' : '✕')}
              </text>
              <text x={p.x} y={p.y + TREE_R + 14} textAnchor="middle" fontSize={12} fill="currentColor">{under}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function IndSetBnBGame() {
  const [choice, setChoice] = useState(1);
  // Every tree so far, newest last, so that moves can be undone.
  const [history, setHistory] = useState(() => [start(1)]);
  const search = history[history.length - 1];

  const { nodes, incumbent, selected } = search;
  const node = nodes[selected];
  const finished = isFinished(search);

  function restart(next: number) {
    setChoice(next);
    setHistory([start(next)]);
  }

  // Looking at another node isn't a move, so only a changed tree is remembered.
  function act(move: (s: Search) => Search) {
    setHistory(h => {
      const last = h[h.length - 1];
      const next = move(last);
      return [...(next.nodes === last.nodes ? h.slice(0, -1) : h), next];
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', fontSize: '0.9em' }}>
        <span>Starting incumbent:</span>
        {STARTS.map((s, i) => (
          <button key={s.label} onClick={() => restart(i)} aria-pressed={i === choice}
            style={{ fontWeight: i === choice ? 700 : 400 }}>
            {s.label}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'flex-start', width: '100%' }}>
        <Instance node={node} onBranch={v => act(s => branch(s, selected, v))} />
        <Tree search={search} onSelect={id => act(s => solve(s, id))} />
      </div>

      <div aria-live="polite" style={{ fontSize: '0.875em', textAlign: 'center', maxWidth: 520, minHeight: '7em' }}>
        <div style={{ color: 'var(--text-muted)' }}>
          Incumbent: {incumbent ? `${setName(incumbent.set)}, weight ${incumbent.value}` : 'none'}.
          {' '}Global dual bound: {globalBound(search)}. Nodes: {nodes.length}.
        </div>
        <div style={{ marginTop: 6 }}>{node.note}</div>
        {finished ? (
          <div style={{ marginTop: 6, color: BEST.stroke, fontWeight: 600 }}>
            Done! {setName(incumbent!.set)} is optimal, proved with {nodes.length} nodes.
            {nodes.length === 3 ? " That's the fewest possible." : ' Can you do it with fewer?'}
          </div>
        ) : (
          <div style={{ marginTop: 6, color: 'var(--text-muted)' }}>
            Click a dashed ? node to solve it, or a dashed numbered node and then a ½ vertex to branch.
          </div>
        )}
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={() => setHistory(h => h.slice(0, -1))} disabled={history.length === 1}>Undo</button>
        <button onClick={() => restart(choice)} disabled={history.length === 1}>Start over</button>
      </div>
    </div>
  );
}
