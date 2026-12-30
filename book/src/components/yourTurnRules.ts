/**
 * The rules that judge the reader's moves in the branch and bound games of
 * chapter 6, and the three-variable integer program of "Your turn!"
 * (YourTurnBnB). JeroslowBnB supplies its own problem.
 *
 * Every branching is on one variable, so a node's feasible region is the root
 * region cut down to a box lo <= x <= hi. The three-variable instance was picked so that the
 * LP at every node has a unique optimal solution, and so that the choices
 * matter: a finished search solves anywhere from 9 to 23 LPs, and picking at random
 * averages about 16.
 */

import type { Vec3 } from './HalfspaceFigures';

export interface Constraint { a: Vec3; b: number }

export const CONSTRAINTS: Constraint[] = [
  { a: [5, 4, 2], b: 15 },
  { a: [5, 2, 4], b: 21 },
];
export const OBJECTIVE: Vec3 = [5, 8, 5];

/** A box containing the whole polytope */
export const LOWER: Vec3 = [0, 0, 0];
export const UPPER: Vec3 = [3, 3, 5];

const EPS = 1e-7;
export const isInteger = (v: number) => Math.abs(v - Math.round(v)) < EPS;
const floor = (v: number) => Math.floor(v + EPS);
export const dot = (u: Vec3, v: Vec3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];

// ─── Regions ──────────────────────────────────────────────────────────────────

const det = (a: Vec3, b: Vec3, c: Vec3) =>
  a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);

/** All the inequalities a·x <= b of a node: the instance's, then the box's */
const inequalities = (lo: Vec3, hi: Vec3): Constraint[] => [
  ...CONSTRAINTS,
  ...[0, 1, 2].flatMap(j => [1, -1].map(sign => {
    const a: Vec3 = [0, 0, 0];
    a[j] = sign;
    return { a, b: sign === 1 ? hi[j] : -lo[j] };
  })),
];

/** The extreme points of a node's region, by solving every triple of tight inequalities */
export function corners(lo: Vec3, hi: Vec3): Vec3[] {
  const all = inequalities(lo, hi);
  const found: Vec3[] = [];
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      for (let k = j + 1; k < all.length; k++) {
        const rows = [all[i], all[j], all[k]];
        const d = det(rows[0].a, rows[1].a, rows[2].a);
        if (Math.abs(d) < EPS) continue;
        const x = [0, 1, 2].map(col => {
          const [r, s, t] = rows.map(row => row.a.map((v, c) => (c === col ? row.b : v)) as Vec3);
          return det(r, s, t) / d;
        }) as Vec3;
        if (all.every(c => dot(c.a, x) <= c.b + EPS) && !found.some(y => y.every((v, c) => Math.abs(v - x[c]) < EPS))) {
          found.push(x);
        }
      }
    }
  }
  return found;
}

/**
 * The polygons bounding a region, corners in order. A region that has flattened
 * to a polygon, a segment or a point comes out as just that.
 */
export function faces(lo: Vec3, hi: Vec3): Vec3[][] {
  const points = corners(lo, hi);
  const seen = new Set<string>();
  return inequalities(lo, hi).flatMap(({ a, b }) => {
    const tight = points.filter(v => Math.abs(dot(a, v) - b) < EPS);
    const key = tight.map(v => points.indexOf(v)).join();
    if (tight.length < 2 || seen.has(key)) return [];
    seen.add(key);

    const centre = [0, 1, 2].map(i => tight.reduce((s, v) => s + v[i], 0) / tight.length) as Vec3;
    const minus = (u: Vec3) => u.map((x, i) => x - centre[i]) as Vec3;
    const e1 = minus(tight[0]);
    const e2: Vec3 = [a[1] * e1[2] - a[2] * e1[1], a[2] * e1[0] - a[0] * e1[2], a[0] * e1[1] - a[1] * e1[0]];
    const angle = (v: Vec3) => Math.atan2(dot(minus(v), e2) / Math.hypot(...e2), dot(minus(v), e1) / Math.hypot(...e1));
    return [[...tight].sort((u, v) => angle(u) - angle(v))];
  });
}

export interface Relaxation { value: number; x: number[] }

/** An integer program to play on. Its objective must be integer on integer points. */
export interface Problem {
  /** The bounds on the variables at the root */
  lower: number[];
  upper: number[];
  /** Solve a node's LP relaxation, or null if it is infeasible */
  solve: (lo: number[], hi: number[]) => Relaxation | null;
  /** How a solution is written */
  point: (x: number[]) => string;
  /** Whether branches are labelled x = 0 and x = 1 */
  binary?: boolean;
}

/** Solve a node's LP relaxation, or null if it is infeasible. */
export function solveLP(lo: Vec3, hi: Vec3): Relaxation | null {
  let best: Relaxation | null = null;
  for (const x of corners(lo, hi)) {
    const value = dot(OBJECTIVE, x);
    if (!best || value > best.value + EPS) best = { value, x };
  }
  return best;
}

/** Numbers are shown as decimals, so they're easy to compare */
export const decimal = (v: number) => String(Number(v.toFixed(2)));

export const point = (x: number[]) => `(${x.map(decimal).join(', ')})`;

export const THREE_VARIABLES: Problem = {
  lower: LOWER,
  upper: UPPER,
  solve: (lo, hi) => solveLP(lo as Vec3, hi as Vec3),
  point,
};

// ─── The search ───────────────────────────────────────────────────────────────

/**
 * pending: created but not solved. solved: its LP is known and it is waiting
 * for a decision. The rest are dealt with.
 */
export type Status = 'pending' | 'solved' | 'branched' | 'infeasible' | 'bound' | 'optimality';
export type Reason = 'infeasible' | 'bound' | 'optimality';

export interface TreeNode {
  id: number;
  parent: number | null;
  lo: number[];
  hi: number[];
  /** The constraint that created the node, empty at the root */
  branch: string;
  status: Status;
  /** Position in the order the LPs were solved */
  order?: number;
  /** Set once solved; null means infeasible */
  lp?: Relaxation | null;
  /** Dual bound, rounded down since the objective is integer on integer points */
  bound: number;
  children?: [number, number];
}

export interface Game {
  problem: Problem;
  nodes: TreeNode[];
  incumbent: { value: number; x: number[]; node: number } | null;
  selected: number;
  done: boolean;
  /** How many of the LPs `finish` solved, if it was used */
  helped?: number;
}

export interface Feedback { kind: 'info' | 'wrong'; text: string }
export interface Move { game: Game; feedback: Feedback }

const SUBSCRIPTS = '₁₂₃₄₅₆₇₈₉';
export const variable = (j: number) => `x${SUBSCRIPTS[j]}`;

export const isActive = (n: TreeNode) => n.status === 'pending' || n.status === 'solved';
export const primalBound = (g: Game) => g.incumbent?.value ?? -Infinity;
export const globalBound = (g: Game) => Math.max(primalBound(g), ...g.nodes.filter(isActive).map(n => n.bound));
export const solvedCount = (g: Game) => g.nodes.filter(n => n.order !== undefined).length;
export const boundText = (v: number) => (v === Infinity ? '∞' : v === -Infinity ? '−∞' : String(v));

export function newGame(problem: Problem): Game {
  const root: TreeNode = { id: 0, parent: null, lo: problem.lower, hi: problem.upper, branch: '', status: 'pending', bound: Infinity };
  return { problem, nodes: [root], incumbent: null, selected: 0, done: false };
}

const update = (game: Game, id: number, change: Partial<TreeNode>): Game => ({
  ...game,
  nodes: game.nodes.map(n => (n.id === id ? { ...n, ...change } : n)),
});

const move = (game: Game, kind: Feedback['kind'], text: string): Move => ({ game, feedback: { kind, text } });

export function solve(game: Game, id: number): Move {
  const node = game.nodes[id];
  if (node.status !== 'pending') return move(game, 'info', "We've already solved this node.");
  // The algorithm solves every node it removes, so this is allowed even if the node could be skipped
  const skippable = node.bound <= primalBound(game)
    ? ` We could have skipped that LP: the inherited bound of ${node.bound} already couldn't beat the incumbent. The algorithm as we wrote it solves it anyway.`
    : '';
  const lp = game.problem.solve(node.lo, node.hi);
  const next = update(game, id, {
    status: 'solved',
    order: solvedCount(game) + 1,
    lp,
    bound: lp ? floor(lp.value) : -Infinity,
  });
  if (!lp) return move(next, 'info', `The LP is infeasible. What should happen to this node?${skippable}`);

  const rounded = isInteger(lp.value) ? '' : `, so nothing here is worth more than ${floor(lp.value)}`;
  return move(next, 'info', `The LP solution is ${game.problem.point(lp.x)} with value ${decimal(lp.value)}${rounded}. What next?${skippable}`);
}

/**
 * Where pruning a node by bound takes a shortcut that the algorithm in the text
 * doesn't: it solves every node it removes, and compares the unrounded LP value.
 */
function boundCaveats(game: Game, node: TreeNode): string {
  const best = primalBound(game);
  const unsolved = node.status === 'pending';
  // An unsolved node's bound came from its parent's LP
  const lp = unsolved ? (node.parent === null ? null : game.nodes[node.parent].lp) : node.lp;
  const skipped = unsolved
    ? ' Technically, this goes against the algorithm as we wrote it, which solves the LP of every node it takes off the list.'
    : '';
  const rounded = lp && lp.value > best + EPS
    ? `${unsolved ? " There's a second shortcut: the parent's" : ' Technically, this goes against the algorithm as we wrote it: the'} LP value of ${decimal(lp.value)} is above the incumbent, and only rounding down, which is safe because every integer solution has an integer value, gets it to ${node.bound}.`
    : '';
  return skipped + rounded;
}

export function prune(game: Game, id: number, reason: Reason): Move {
  const node = game.nodes[id];
  const best = primalBound(game);
  const wrong = (text: string) => move(game, 'wrong', text);
  if (!isActive(node)) return wrong("This node has already been dealt with.");

  if (reason === 'bound') {
    if (node.status === 'solved' && !node.lp) {
      return wrong('The algorithm prunes this one for a different reason: its LP has no solution at all.');
    }
    if (node.bound > best) {
      if (!game.incumbent) return wrong("We don't have an incumbent yet, so no bound is bad enough to prune by.");
      return wrong(`This node's bound is ${boundText(node.bound)} and the incumbent is worth ${best}, so there could be something better in here.`
        + (node.lp && node.lp.x.every(isInteger) ? ' Look closely at its solution.' : ''));
    }
    const said = node.status === 'pending'
      ? `Pruned by bound, without even solving it: its bound of ${boundText(node.bound)} can't beat ${best}.`
      : `Pruned by bound: ${boundText(node.bound)} can't beat ${best}.`;
    return move(update(game, id, { status: 'bound' }), 'info', said + boundCaveats(game, node));
  }

  if (node.status === 'pending') {
    return wrong("We haven't solved this node's LP, so all we know about it is the bound it inherited from its parent.");
  }

  if (reason === 'infeasible') {
    if (node.lp) return wrong(`The LP here is feasible: ${game.problem.point(node.lp.x)} satisfies every constraint of this node.`);
    return move(update(game, id, { status: 'infeasible' }), 'info', 'Pruned by infeasibility.');
  }

  if (!node.lp) return wrong("There's no solution here at all, optimal or otherwise.");
  const { x, value } = node.lp;
  const fractional = x.map((_, j) => j).filter(j => !isInteger(x[j]));
  if (fractional.length) {
    return wrong(`${variable(fractional[0])} = ${decimal(x[fractional[0]])} is fractional, so this isn't a solution to the integer program.`);
  }
  if (value <= best + EPS) {
    return move(update(game, id, { status: 'optimality' }), 'info', "Pruned by optimality. It doesn't beat the incumbent, so the algorithm as we wrote it would have called this pruning by bound.");
  }
  return move(
    { ...update(game, id, { status: 'optimality' }), incumbent: { value: Math.round(value), x, node: id } },
    'info',
    `Pruned by optimality, and ${game.problem.point(x)} is our new incumbent with value ${decimal(value)}. Check whether any active node can now be pruned by bound.`,
  );
}

/** Split a solved node on x_j, at its LP value. */
export function branch(game: Game, id: number, j: number): Move {
  const node = game.nodes[id];
  const wrong = (text: string) => move(game, 'wrong', text);
  if (node.status === 'pending') return wrong('Solve the LP first, so we know where to split.');
  if (node.status !== 'solved') return wrong("This node has already been dealt with.");
  if (!node.lp) return wrong("There's nothing to split: this node is infeasible.");
  const best = primalBound(game);
  if (node.lp.value <= best + EPS) {
    return wrong(`The LP value here, ${decimal(node.lp.value)}, can't beat the incumbent, worth ${best}, so the algorithm prunes this node by bound. Branching wouldn't hurt the answer, it would only give us more work to do.`);
  }
  const value = node.lp.x[j];
  if (isInteger(value)) {
    return wrong(`${variable(j)} = ${decimal(value)} is already an integer here, so branching on it wouldn't cut off this solution.`);
  }

  const down = floor(value);
  const first = game.nodes.length;
  const children = [0, 1].map((side): TreeNode => {
    const lo = [...node.lo];
    const hi = [...node.hi];
    if (side === 0) hi[j] = down;
    else lo[j] = down + 1;
    return {
      id: first + side,
      parent: id,
      lo,
      hi,
      branch: game.problem.binary ? `${variable(j)} = ${down + side}`
        : side === 0 ? `${variable(j)} ≤ ${down}` : `${variable(j)} ≥ ${down + 1}`,
      status: 'pending',
      bound: node.bound,
    };
  });
  const split = update(game, id, { status: 'branched', children: [first, first + 1] });
  const next = { ...split, nodes: [...split.nodes, ...children] };
  const made = `Branched on ${variable(j)}: ${children[0].branch} and ${children[1].branch}.`;
  // Only rounding rules this node out, and the algorithm doesn't round
  const rounding = node.bound <= best
    ? ` Pruning by bound would have made sense here, since rounding ${decimal(node.lp.value)} down to ${node.bound} shows there's nothing better inside. The algorithm as we wrote it wouldn't do that, though, so this is fine.`
    : '';
  return move(next, 'info', `${made} Pick any active node to work on next.${rounding}`);
}

/** The reader claims the incumbent is optimal. */
export function declare(game: Game): Move {
  if (!game.incumbent) return move(game, 'wrong', "We don't have a feasible solution yet, so there's nothing to declare optimal.");
  const bound = globalBound(game);
  if (bound > game.incumbent.value) {
    return move(game, 'wrong', `Not yet. The global dual bound is ${boundText(bound)} and the incumbent is worth ${game.incumbent.value}, so an active node could still hold something better.`);
  }
  const left = game.nodes.filter(isActive).length;
  const caveat = left
    ? ` Technically, this goes against the algorithm as we wrote it, which only stops once the node list is empty. But the ${left === 1 ? 'node' : `${left} nodes`} still on it can't hold anything better.`
    : '';
  return move(
    { ...game, done: true },
    'info',
    `Correct! ${game.problem.point(game.incumbent.x)} is optimal with value ${game.incumbent.value}.${caveat}`,
  );
}

/**
 * Carry out the algorithm from wherever the reader is until no node is left,
 * branching on the first fractional variable.
 */
export function finish(game: Game): Move {
  let next = game;
  for (let node = next.nodes.find(isActive); node; node = next.nodes.find(isActive)) {
    const { id } = node;
    if (node.status === 'pending') next = solve(next, id).game;
    const { lp } = next.nodes[id];
    if (!lp) next = prune(next, id, 'infeasible').game;
    else if (lp.value <= primalBound(next) + EPS) next = prune(next, id, 'bound').game;
    else if (lp.x.every(isInteger)) next = prune(next, id, 'optimality').game;
    else next = branch(next, id, lp.x.findIndex(v => !isInteger(v))).game;
  }
  const { x, value } = next.incumbent!;
  return move(
    { ...next, done: true, helped: solvedCount(next) - solvedCount(game) },
    'info',
    `No active nodes are left, so ${next.problem.point(x)} is optimal with value ${value}.`,
  );
}

/** A node's branching constraints, tightest only, e.g. "x₂ ≤ 1, x₁ ≥ 2" */
export function describe({ lower, upper }: Problem, node: TreeNode): string {
  const parts = lower.flatMap((_, j) => {
    if (node.lo[j] === node.hi[j]) return [`${variable(j)} = ${node.lo[j]}`];
    return [
      ...(node.lo[j] > lower[j] ? [`${variable(j)} ≥ ${node.lo[j]}`] : []),
      ...(node.hi[j] < upper[j] ? [`${variable(j)} ≤ ${node.hi[j]}`] : []),
    ];
  });
  return parts.length ? parts.join(', ') : 'no extra constraints';
}
