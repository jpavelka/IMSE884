/**
 * The bookkeeping behind NodeSelectionGame: branch and bound on the instance of
 * PseudoCostBnB, where the reader only picks which active node comes next, by
 * whichever rule is asked for. Branching is on the most fractional variable, so
 * that how a node splits doesn't depend on the order the nodes are taken in.
 */

import { PROBLEM } from './pseudoCostRules';
import {
  branch, isActive, isInteger, newGame, primalBound, prune, solve,
  type Game, type TreeNode,
} from './yourTurnRules';

export type Rule = 'depth' | 'bound';

/** The active nodes a rule is willing to take next. Ties are all accepted. */
export function allowed({ nodes }: Game, rule: Rule): TreeNode[] {
  const active = nodes.filter(isActive);
  if (!active.length) return [];
  if (rule === 'bound') {
    const best = Math.max(...active.map(n => n.bound));
    return active.filter(n => n.bound === best);
  }
  // Ids are handed out in order of creation, and siblings are created together
  const { parent } = active[active.length - 1];
  return active.filter(n => n.parent === parent);
}

const distanceToHalf = (v: number) => Math.abs(v - Math.floor(v) - 0.5);

/**
 * Take a node off the list: solve its LP, then prune it or branch on it, and
 * throw out any waiting node that a new incumbent rules out.
 */
export function process(before: Game, id: number): Game {
  let game = solve(before, id).game;
  const { lp } = game.nodes[id];
  if (!lp) game = prune(game, id, 'infeasible').game;
  else if (game.nodes[id].bound <= primalBound(game)) game = prune(game, id, 'bound').game;
  else if (lp.x.every(isInteger)) game = prune(game, id, 'optimality').game;
  else {
    const j = lp.x.map((_, k) => k).filter(k => !isInteger(lp.x[k]))
      .reduce((a, b) => (distanceToHalf(lp.x[b]) < distanceToHalf(lp.x[a]) ? b : a));
    game = branch(game, id, j).game;
  }
  for (const node of game.nodes.filter(isActive)) {
    if (node.bound <= primalBound(game)) game = prune(game, node.id, 'bound').game;
  }
  return { ...game, selected: id, done: !game.nodes.some(isActive) };
}

/** The root is taken for the reader, since there is nothing to choose */
export const start = () => process(newGame(PROBLEM), 0);
