/**
 * The branch and bound tree of the knapsack example, as it stands after
 * `step` of the stages in the text. The layout is shared, so the tree grows
 * in place from one figure to the next. Omit `step` for the finished tree.
 *
 * With `interactive`, hovering, tapping or focusing a node of the finished tree
 * pops up how it was solved, so it also needs a client:* directive.
 */

import { useState } from 'react';
import katex from 'katex';
import { Graph } from './Graph';

type TreeNode = {
  id: string; x: number; y: number;
  parent?: string; branch?: string;
  note: string; notePosition?: 'above' | 'below';
  created: number;  // stage at which the node is added to the list
  solved: number;   // stage at which it is removed from the list and solved
  result?: 'pruned' | 'optimal';
};

const FINAL = 4;
const WIDTH = 500;

const NODES: TreeNode[] = [
  { id: '0', x: 220, y: 50,  note: '36.2', created: 1, solved: 1 },
  { id: '1', x: 320, y: 140, note: '36', parent: '0', branch: 'x₄ = 1', created: 1, solved: 2 },
  { id: '6', x: 100, y: 140, note: '33.67', notePosition: 'below', parent: '0', branch: 'x₄ = 0', created: 1, solved: 4, result: 'pruned' },
  { id: '2', x: 420, y: 230, note: '34', notePosition: 'below', parent: '1', branch: 'x₁ = 1', created: 2, solved: 3, result: 'optimal' },
  { id: '3', x: 220, y: 230, note: '35.17', parent: '1', branch: 'x₁ = 0', created: 2, solved: 3 },
  { id: '4', x: 140, y: 320, note: '31', notePosition: 'below', parent: '3', branch: 'x₃ = 0', created: 3, solved: 4, result: 'pruned' },
  { id: '5', x: 300, y: 320, note: 'infeasible', notePosition: 'below', parent: '3', branch: 'x₃ = 1', created: 3, solved: 4, result: 'pruned' },
];

const RESULT_STYLES = {
  optimal: { fill: 'color-mix(in srgb, #2563eb 25%, var(--bg))', stroke: '#2563eb', strokeWidth: 3 },
  pruned:  { fill: 'color-mix(in srgb, #dc2626 18%, var(--bg))', stroke: '#dc2626', strokeWidth: 2 },
};

/**
 * What happened at each node of the finished tree. Strings alternate between
 * text and TeX, split on `$`. The numbers follow the worked example in the text.
 */
const DETAILS: Record<string, { solution: string; incumbent: string; decision: string }> = {
  '0': {
    solution: '$x = (1, 1, 0, 4/5)$, value $36.2$',
    incumbent: 'None yet.',
    decision: 'Fractional, so branch on $x_4$.',
  },
  '1': {
    solution: '$x = (1/2, 1, 0, 1)$, value $36$',
    incumbent: 'None yet.',
    decision: 'Fractional, so branch on $x_1$.',
  },
  '2': {
    solution: '$x = (1, 0, 0, 1)$, value $34$',
    incumbent: 'None yet.',
    decision: 'Integer, so prune by optimality. This is the new incumbent, $\\underline{z} = 34$. We will eventually find out that it is optimal.',
  },
  '3': {
    solution: '$x = (0, 1, 1/6, 1)$, value $\\approx 35.17$',
    incumbent: '$\\underline{z} = 34$',
    decision: 'Fractional, and $35.17 > 34$, so branch on $x_3$.',
  },
  '4': {
    solution: '$x = (0, 1, 0, 1)$, value $31$',
    incumbent: '$\\underline{z} = 34$',
    decision: 'Prune by bound, since $31 \\leq 34$.',
  },
  '5': {
    solution: 'None, since items 3 and 4 alone weigh $11 > 7$.',
    incumbent: '$\\underline{z} = 34$',
    decision: 'Prune by infeasibility.',
  },
  '6': {
    solution: '$x = (1, 1, 2/3, 0)$, value $\\approx 33.67$',
    incumbent: '$\\underline{z} = 34$',
    decision: 'Prune by bound, since $33.67 \\leq 34$.',
  },
};

/** The nodes from the root down to `id` */
function pathTo(id: string): TreeNode[] {
  const node = NODES.find(n => n.id === id)!;
  return node.parent ? [...pathTo(node.parent), node] : [node];
}

/** Text with TeX between `$`s */
function Mixed({ children }: { children: string }) {
  return <>{children.split('$').map((part, i) => i % 2
    ? <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part, { throwOnError: false }) }} />
    : part)}</>;
}

/** A branch such as `x₄ = 1` as TeX */
const branchTex = (branch: string) => branch.replace(/[₀-₉]/, d => `_${d.charCodeAt(0) - 0x2080}`);

function NodeDetails({ id }: { id: string }) {
  const path = pathTo(id);
  const node = path[path.length - 1];
  const { solution, incumbent, decision } = DETAILS[id];
  const fixed = path.slice(1).map(n => branchTex(n.branch!)).join(',\\ ');
  return (
    <>
      <div><strong>Node {id}</strong> (path: {path.map(n => n.id).join(' → ')})</div>
      <div>Fixed: <Mixed>{fixed ? `$${fixed}$` : 'nothing'}</Mixed></div>
      <div>Solution: <Mixed>{solution}</Mixed></div>
      <div>Incumbent when solved: <Mixed>{incumbent}</Mixed></div>
      <div style={{ color: node.result ? RESULT_STYLES[node.result].stroke : undefined }}>
        <Mixed>{decision}</Mixed>
      </div>
    </>
  );
}

export function KnapsackBnBTree({ step = FINAL, interactive = false }: { step?: number; interactive?: boolean }) {
  const [active, setActive] = useState<string | null>(null);
  const path = active ? pathTo(active) : [];

  const shown = NODES.filter(n => n.created <= step);
  const pending = (n: TreeNode) => n.solved > step;

  const height = Math.max(...shown.map(n => n.y)) + 50;

  const tree = (
    <Graph
      width={WIDTH}
      height={height}
      nodes={shown.map(n => ({
        id: n.id, x: n.x, y: n.y, notePosition: n.notePosition,
        // A pending node has no number or value yet
        ...(pending(n) ? { label: '' } : { note: n.note }),
      }))}
      edges={shown.filter(n => n.parent).map(n => ({ from: n.parent!, to: n.id, label: n.branch }))}
      edgeWeightOnTop
      nodeStyles={Object.fromEntries(shown.map(n => {
        if (pending(n)) return [n.id, { strokeDasharray: '5 4' }];
        const style = n.result ? RESULT_STYLES[n.result] : {};
        // Thicker outlines trace the way down from the root to the active node
        return [n.id, path.includes(n) ? { ...style, strokeWidth: n.id === active ? 5 : 3.5 } : style];
      }))}
      edgeStyles={Object.fromEntries(path.slice(1).map(n => [`${n.parent},${n.id}`, { strokeWidth: 3.5 }]))}
      {...(interactive ? { onNodeHover: setActive } : {})}
    />
  );
  if (!interactive) return tree;

  // The popup hangs below its node, so the path up to the root stays in view
  const node = path[path.length - 1];
  const across = node ? (node.x / WIDTH) * 100 : 0;

  return (
    <div style={{ width: WIDTH, maxWidth: '100%', margin: '0 auto', position: 'relative' }}>
      {tree}
      {node && (
        <div style={{
          // Shifting left by the same percentage as the offset keeps the box inside the figure
          position: 'absolute', left: `${across}%`, top: `${((node.y + 42) / height) * 100}%`,
          transform: `translateX(-${across}%)`, zIndex: 10, pointerEvents: 'none',
          width: 'max-content', maxWidth: 'min(320px, 100%)', textAlign: 'left',
          padding: '0.4rem 0.65rem', background: 'var(--bg)', border: '1px solid var(--border)',
          borderRadius: 6, boxShadow: '0 2px 8px rgba(0,0,0,0.2)', fontSize: '0.85rem', lineHeight: 1.5,
        }}>
          <NodeDetails id={node.id} />
        </div>
      )}
    </div>
  );
}
