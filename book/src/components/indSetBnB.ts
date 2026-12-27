/**
 * Branch and bound on the independent set instance of chapter 1, as played in
 * IndSetBnBGame: the LP relaxation of the edge formulation, and the rules for
 * solving, pruning and branching on nodes of the enumeration tree.
 */

export const VERTICES = [
  { id: 'a', weight: 3 }, { id: 'b', weight: 6 }, { id: 'c', weight: 4 }, { id: 'd', weight: 6 },
  { id: 'e', weight: 2 }, { id: 'f', weight: 8 }, { id: 'g', weight: 3 }, { id: 'h', weight: 2 },
];
export const EDGES = ['ab', 'bc', 'be', 'cd', 'df', 'dg', 'ef', 'fg', 'fh'].map(e => [e[0], e[1]]);

export type Fixing = Record<string, 0 | 1>;
export interface Relaxation { value: number; x: Record<string, number> }

/**
 * Solve the LP relaxation with some variables fixed. The vertices of this
 * polytope are half-integral, so it is enough to try 0, 1/2 and 1. An integer
 * solution is returned whenever one of them is optimal.
 */
export function solveRelaxation(fix: Fixing): Relaxation {
  const x: Record<string, number> = {};
  let best: Relaxation = { value: -Infinity, x };
  let bestIsInteger = false;

  function extend(i: number, value: number, integer: boolean) {
    if (i === VERTICES.length) {
      if (value > best.value || (value === best.value && integer && !bestIsInteger)) {
        best = { value, x: { ...x } };
        bestIsInteger = integer;
      }
      return;
    }
    const { id, weight } = VERTICES[i];
    for (const v of id in fix ? [fix[id]] : [1, 0.5, 0]) {
      x[id] = v;
      // Edges to vertices that come later are checked when we get to them.
      if (EDGES.every(([p, q]) => (q !== id || x[p] + v <= 1))) {
        extend(i + 1, value + weight * v, integer && v !== 0.5);
      }
    }
  }

  extend(0, 0, true);
  return best;
}

export const members = (x: Record<string, number>) => VERTICES.filter(v => x[v.id] === 1).map(v => v.id);
export const setName = (ids: string[]) => `{${ids.join(', ')}}`;

export const STARTS = [
  { label: 'None', incumbent: null },
  { label: 'Greedy (14)', incumbent: { value: 14, set: ['b', 'f'] } },
  { label: 'Optimal (15)', incumbent: { value: 15, set: ['a', 'c', 'f'] } },
];

export type Status = 'unsolved' | 'open' | 'branched' | 'bound' | 'optimality';

export interface TreeNode {
  id: number;
  parent: number | null;
  fix: Fixing;
  status: Status;
  /** Position in the order the relaxations were solved. */
  order?: number;
  lp?: Relaxation;
  /** Dual bound, rounded down since the weights are integers. */
  bound: number;
  /** What happened to the node, for the reader. */
  note: string;
  children?: [number, number];
  branchedOn?: string;
}

export interface Search {
  nodes: TreeNode[];
  incumbent: { value: number; set: string[]; node?: number } | null;
  selected: number;
}

const value = (s: Search) => s.incumbent?.value ?? -Infinity;

/** Solve a node's relaxation, then prune whatever that lets us prune. */
export function solve(search: Search, id: number): Search {
  if (search.nodes[id].status !== 'unsolved') return { ...search, selected: id };

  const nodes = search.nodes.map(n => ({ ...n }));
  const node = nodes[id];
  const lp = solveRelaxation(node.fix);
  let incumbent = search.incumbent;

  node.lp = lp;
  node.bound = Math.floor(lp.value);
  node.order = nodes.filter(n => n.order !== undefined).length;

  const rounded = node.bound < lp.value ? `, which rounds down to ${node.bound}` : '';
  const found = `The LP value is ${lp.value}${rounded}.`;
  if (node.bound <= value(search)) {
    node.status = 'bound';
    node.note = `${found} That can't beat the incumbent, so we prune by bound.`;
  } else if (Object.values(lp.x).every(v => v !== 0.5)) {
    node.status = 'optimality';
    node.note = `${found} The solution ${setName(members(lp.x))} is integer, so it's the new incumbent and we prune by optimality.`;
    incumbent = { value: lp.value, set: members(lp.x), node: id };
  } else {
    node.status = 'open';
    node.note = `${found} It's fractional and could beat the incumbent, so branch on a vertex with value ½.`;
  }

  const best = incumbent?.value ?? -Infinity;
  for (const n of nodes) {
    if ((n.status === 'open' || n.status === 'unsolved') && n.bound <= best) {
      n.note = `Its bound of ${n.bound} can't beat the incumbent, so we prune it by bound${n.lp ? '' : ' without solving it'}.`;
      n.status = 'bound';
    }
  }
  return { nodes, incumbent, selected: id };
}

/** Split an open node on a fractional vertex: first taking it, then leaving it out. */
export function branch(search: Search, id: number, vertex: string): Search {
  const node = search.nodes[id];
  if (node.status !== 'open' || node.lp?.x[vertex] !== 0.5) return search;

  const first = search.nodes.length;
  const children = ([1, 0] as const).map((v, i): TreeNode => ({
    id: first + i,
    parent: id,
    fix: { ...node.fix, [vertex]: v },
    status: 'unsolved',
    bound: node.bound,
    note: '',
  }));
  const parent: TreeNode = {
    ...node,
    status: 'branched',
    children: [first, first + 1],
    branchedOn: vertex,
    note: `${node.note.split('. ')[0]}. We branched on ${vertex}.`,
  };
  return { ...search, nodes: [...search.nodes.map(n => (n.id === id ? parent : n)), ...children] };
}

/** A new search, with the root already solved. */
export function start(choice: number): Search {
  const root: TreeNode = { id: 0, parent: null, fix: {}, status: 'unsolved', bound: Infinity, note: '' };
  return solve({ nodes: [root], incumbent: STARTS[choice].incumbent, selected: 0 }, 0);
}

export const isFinished = (s: Search) => s.nodes.every(n => n.status !== 'open' && n.status !== 'unsolved');

export const globalBound = (s: Search) => Math.max(
  value(s),
  ...s.nodes.filter(n => n.status === 'open' || n.status === 'unsolved').map(n => n.bound),
);
