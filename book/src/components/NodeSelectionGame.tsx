/**
 * Branch and bound where the reader's only job is picking the next node, by
 * depth-first or best-bound selection, drawn afresh for every pick. The
 * bookkeeping is in nodeSelectionRules.ts. Render with client:only, since the
 * first rule is random.
 */

import { useState } from 'react';
import { Tree } from './YourTurnBnB';
import { NODE_STYLES } from './graphStyles';
import { allowed, process, start, type Rule } from './nodeSelectionRules';
import { boundText, decimal, isActive, point, solvedCount, type Game, type TreeNode } from './yourTurnRules';

const row = { display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' } as const;

const RULES: Record<Rule, string> = { depth: 'depth-first', bound: 'best-bound' };
const draw = (): Rule => (Math.random() < 0.5 ? 'depth' : 'bound');

/** A waiting node has no number yet, so it goes by its branch and bound */
const name = (n: TreeNode) => `${n.branch} (bound ${boundText(n.bound)})`;

/** What happened to the node that was just taken */
function report(before: Game, after: Game, id: number) {
  const node = after.nodes[id];
  const lp = node.lp;
  const fate = !lp ? 'Its LP is infeasible, so we prune it.'
    : node.status === 'bound' ? `Its LP value of ${decimal(lp.value)} can't beat the incumbent, so we prune it.`
    : node.status === 'optimality' ? `Its LP solution is an integer point worth ${decimal(lp.value)}, our new incumbent.`
    : `Its LP value is ${decimal(lp.value)}, with a fractional solution, so we branch.`;
  // Nodes thrown out without ever being solved
  const dropped = after.nodes.filter(n => n.id !== id && n.status === 'bound' && before.nodes[n.id]?.status !== 'bound').length;
  return dropped ? `${fate} We also throw out ${dropped} waiting ${dropped === 1 ? 'node' : 'nodes'} by bound.` : fate;
}

/** Why the rule doesn't take this node */
function objection(game: Game, rule: Rule, node: TreeNode) {
  return rule === 'bound'
    ? `The node ${name(node)} doesn't have the largest bound among the active nodes.`
    : `There are active nodes that were created more recently than ${name(node)}.`;
}

export function NodeSelectionGame() {
  const [game, setGame] = useState(start);
  const [rule, setRule] = useState(draw);
  const [said, setSaid] = useState<{ wrong: boolean; text: string }>({ wrong: false, text: 'We solved the root and branched on it.' });
  const [misses, setMisses] = useState(0);

  function take(id: number) {
    const node = game.nodes[id];
    if (game.done) return;
    if (!isActive(node)) {
      setSaid({ wrong: false, text: "That node has already been dealt with. Pick an active one, drawn dashed." });
    } else if (!allowed(game, rule).some(n => n.id === id)) {
      setSaid({ wrong: true, text: objection(game, rule, node) });
      setMisses(m => m + 1);
    } else {
      const after = process(game, id);
      setSaid({ wrong: false, text: report(game, after, id) });
      setGame(after);
      setRule(draw());
    }
  }

  function restart() {
    setGame(start());
    setRule(draw());
    setSaid({ wrong: false, text: 'We solved the root and branched on it.' });
    setMisses(0);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
      <div style={{ ...row, fontSize: '0.875em', color: 'var(--text-muted)', columnGap: 18 }}>
        <span>Incumbent: {game.incumbent ? `${point(game.incumbent.x)}, value ${game.incumbent.value}` : 'none'}</span>
        <span>LPs solved: {solvedCount(game)}</span>
        <span>Misses: {misses}</span>
      </div>

      <Tree game={game} collapse={false} onSelect={take} />

      <div aria-live="polite" style={{ fontSize: '0.9em', textAlign: 'center', maxWidth: 560, minHeight: '4.5em' }}>
        <div style={{ color: said.wrong ? NODE_STYLES.wrong.stroke : 'var(--text-muted)' }}>
          {said.wrong && <strong>Not quite. </strong>}{said.text}
        </div>
        <strong>
          {game.done
            ? `No active nodes are left, so ${point(game.incumbent!.x)} is optimal with value ${game.incumbent!.value}. You missed ${misses} ${misses === 1 ? 'time' : 'times'}.`
            : <>Take the next node by <em>{RULES[rule]}</em> selection.</>}
        </strong>
      </div>

      <button type="button" onClick={restart}>Start over</button>
    </div>
  );
}
