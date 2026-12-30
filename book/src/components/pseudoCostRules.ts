/**
 * The instance and the bookkeeping behind PseudoCostBnB: a binary program with
 * three constraints, searched best-bound first. The reader picks each branching
 * variable by its pseudo-cost score; everything else is done here.
 *
 * The instance was found by random search. The reader makes seven choices (six
 * with at least two candidates, three with at least three), every variable ends
 * up with pseudo-costs of its own, and no choice or node selection is close to
 * a tie. The tree has 15 nodes and takes 19 LPs, counting strong branching.
 */

import {
  branch, isActive, isInteger, newGame, point, primalBound, prune, solve, solvedCount,
  type Game, type Problem, type Relaxation,
} from './yourTurnRules';

export const OBJECTIVE = [14, 11, 13, 10, 8, 12];
export const CONSTRAINTS = [
  { a: [3, 3, 9, 2, 9, 7], b: 16 },
  { a: [8, 7, 1, 6, 6, 2], b: 15 },
  { a: [3, 1, 5, 6, 1, 8], b: 12 },
];

const EPS = 1e-7;
const dot = (u: number[], v: number[]) => u.reduce((s, x, i) => s + x * v[i], 0);

/** Gaussian elimination, or null if the system is singular */
function linearSolve(M: number[][], rhs: number[]): number[] | null {
  const rows = M.map((r, i) => [...r, rhs[i]]);
  const k = rows.length;
  for (let i = 0; i < k; i++) {
    let p = i;
    for (let q = i + 1; q < k; q++) if (Math.abs(rows[q][i]) > Math.abs(rows[p][i])) p = q;
    if (Math.abs(rows[p][i]) < EPS) return null;
    [rows[i], rows[p]] = [rows[p], rows[i]];
    for (let q = 0; q < k; q++) {
      if (q === i) continue;
      const factor = rows[q][i] / rows[i][i];
      rows[q] = rows[q].map((v, c) => v - factor * rows[i][c]);
    }
  }
  return rows.map((r, i) => r[k] / r[i]);
}

const subsets = (items: number[], k: number): number[][] =>
  k === 0 ? [[]] : items.flatMap((item, i) => subsets(items.slice(i + 1), k - 1).map(s => [item, ...s]));

/**
 * Solve a node's LP relaxation by trying every vertex: k variables strictly
 * between their bounds, fixed by k tight constraints, the rest at a bound.
 */
function solveLP(lo: number[], hi: number[]): Relaxation | null {
  const free = lo.map((_, j) => j).filter(j => lo[j] !== hi[j]);
  let best: Relaxation | null = null;
  for (let k = 0; k <= Math.min(CONSTRAINTS.length, free.length); k++) {
    for (const basic of subsets(free, k)) {
      const rest = free.filter(j => !basic.includes(j));
      for (const tight of subsets(CONSTRAINTS.map((_, i) => i), k)) {
        for (let bits = 0; bits < 1 << rest.length; bits++) {
          const x = [...lo];
          rest.forEach((j, i) => { x[j] = (bits >> i) & 1; });
          const solved = linearSolve(
            tight.map(t => basic.map(j => CONSTRAINTS[t].a[j])),
            tight.map(t => CONSTRAINTS[t].b - rest.reduce((s, j) => s + CONSTRAINTS[t].a[j] * x[j], 0)
              - lo.reduce((s, v, j) => s + (lo[j] === hi[j] ? CONSTRAINTS[t].a[j] * v : 0), 0)),
          );
          if (!solved) continue;
          basic.forEach((j, i) => { x[j] = solved[i]; });
          if (x.some(v => v < -EPS || v > 1 + EPS)) continue;
          if (CONSTRAINTS.some(c => dot(c.a, x) > c.b + EPS)) continue;
          const value = dot(OBJECTIVE, x);
          if (!best || value > best.value + EPS) best = { value, x };
        }
      }
    }
  }
  return best;
}

export const PROBLEM: Problem = {
  lower: OBJECTIVE.map(() => 0),
  upper: OBJECTIVE.map(() => 1),
  binary: true,
  solve: solveLP,
  point,
};

export const DOWN = 0;
export const UP = 1;

/** One measured drop in the bound, from forcing a variable to 0 or 1 */
export interface Observation {
  /** The number of the node that was branched */
  node: number;
  /** The LP values of the parent and the child */
  from: number;
  to: number;
  /** The variable's value in the parent's solution */
  value: number;
  /** Measured by trying the branching out, before choosing one */
  strong: boolean;
  /** Drop in the bound per unit the variable moved */
  perUnit: number;
}

/** What has been seen so far, for each variable, down and up */
export type Observations = [Observation[], Observation[]][];

export interface State {
  game: Game;
  observed: Observations;
  /** The node the reader is branching, or null once the search is over */
  current: number | null;
  /** LPs solved, counting the ones strong branching used */
  lps: number;
}

export const fractional = (x: number[]) => x.map((_, j) => j).filter(j => !isInteger(x[j]));

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

/**
 * A variable's pseudo-cost. Until it has one of its own, it borrows the average
 * of the other variables' in the same direction.
 */
export function pseudoCost(observed: Observations, j: number, side: number) {
  const average = (list: Observation[]) => mean(list.map(o => o.perUnit));
  const own = observed[j][side];
  if (own.length) return { value: average(own), count: own.length, borrowed: [] };
  const borrowed = observed.flatMap((o, k) => (o[side].length ? [{ j: k, value: average(o[side]) }] : []));
  return { value: mean(borrowed.map(b => b.value)), count: 0, borrowed };
}

export function score(observed: Observations, x: number[], j: number) {
  const f = x[j] - Math.floor(x[j]);
  return f * pseudoCost(observed, j, DOWN).value * (1 - f) * pseudoCost(observed, j, UP).value;
}

/** The fractional variable with the largest score */
export function bestVariable(observed: Observations, x: number[]) {
  return fractional(x).reduce((best, j) => (score(observed, x, j) > score(observed, x, best) ? j : best));
}

/** How far a variable has to move to reach 0 or 1 */
export const distance = (value: number, side: number) => (side === DOWN ? value : 1 - value);

/** What a child's LP tells us about x_j */
const observe = (
  node: number, parent: Relaxation, child: Relaxation, j: number, side: number, strong: boolean,
): Observation => ({
  node,
  from: parent.value,
  to: child.value,
  value: parent.x[j],
  strong,
  perUnit: (parent.value - child.value) / distance(parent.x[j], side),
});

/** The root is solved and every fractional variable there is strong branched */
export function start(): State {
  const game = solve(newGame(PROBLEM), 0).game;
  const root = game.nodes[0].lp!;
  const observed: Observations = OBJECTIVE.map(() => [[], []]);
  for (const j of fractional(root.x)) {
    for (const side of [DOWN, UP]) {
      const lo = [...PROBLEM.lower];
      const hi = [...PROBLEM.upper];
      lo[j] = hi[j] = side;
      observed[j][side].push(observe(1, root, solveLP(lo, hi)!, j, side, true));
    }
  }
  return { game, observed, current: 0, lps: 1 + 2 * fractional(root.x).length };
}

/**
 * Branch the current node on x_j, solve both children, record what we learned,
 * prune whatever we can and move on to the node with the best bound.
 */
export function step(state: State, j: number): State {
  const id = state.current!;
  const { lp: parentLP, order } = state.game.nodes[id];
  const parent = parentLP!;
  let game = branch(state.game, id, j).game;
  const observed: Observations = state.observed.map(o => [[...o[0]], [...o[1]]]);
  // At the root, strong branching already solved and recorded both children
  const atRoot = id === 0;

  game.nodes[id].children!.forEach((child, side) => {
    game = solve(game, child).game;
    const lp = game.nodes[child].lp;
    if (!lp) {
      game = prune(game, child, 'infeasible').game;
      return;
    }
    if (!atRoot) observed[j][side].push(observe(order!, parent, lp, j, side, false));
    if (lp.value <= primalBound(game) + EPS) game = prune(game, child, 'bound').game;
    else if (lp.x.every(isInteger)) game = prune(game, child, 'optimality').game;
  });

  // A better incumbent may rule out nodes that were already waiting
  for (const node of game.nodes.filter(isActive)) {
    if (node.lp!.value <= primalBound(game) + EPS) game = prune(game, node.id, 'bound').game;
  }

  const next = game.nodes.filter(isActive).sort((a, b) => b.lp!.value - a.lp!.value)[0];
  const lps = state.lps + (atRoot ? 0 : solvedCount(game) - solvedCount(state.game));
  return {
    game: { ...game, selected: next?.id ?? id, done: !next },
    observed,
    current: next?.id ?? null,
    lps,
  };
}
