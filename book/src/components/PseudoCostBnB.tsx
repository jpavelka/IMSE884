/**
 * Branch and bound where the reader's only job is picking the branching
 * variable by its pseudo-cost score. The scores stay hidden until a choice is
 * made, unless the reader asks to have them filled in. The instance and the bookkeeping are in pseudoCostRules.ts.
 */

import { useState, type SyntheticEvent } from 'react';
import { Tree } from './YourTurnBnB';
import { NODE_STYLES } from './graphStyles';
import { decimal, describe, isInteger, point, variable } from './yourTurnRules';
import {
  DOWN, UP, OBJECTIVE, bestVariable, distance, fractional, pseudoCost, score, start, step,
  type Observations, type State,
} from './pseudoCostRules';

const row = { display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' } as const;
const cell = { padding: '3px 10px', textAlign: 'center', whiteSpace: 'nowrap' } as const;
const CHANGED = 'color-mix(in srgb, #2563eb 16%, transparent)';

type Pick = { j: number; right: boolean };
/** A number in the table, and where to put its explanation */
type Hover = { j: number; what: number | 'score'; top: number };

/** Three places, so that the divisions shown come out about right */
const precise = (v: number) => String(Number(v.toFixed(3)));

/** Where a pseudo-cost came from: (drop in the bound) / (distance moved) */
function Accounting({ observed, j, side }: { observed: Observations; j: number; side: number }) {
  const { value, count, borrowed } = pseudoCost(observed, j, side);
  return (
    <>
      <strong>{side === DOWN ? 'P⁻' : 'P⁺'} of {variable(j)}</strong>
      {observed[j][side].map(o => (
        <div key={o.node}>
          Node {o.node}{o.strong ? ' (strong)' : ''}: ({decimal(o.from)} − {decimal(o.to)}) / {precise(distance(o.value, side))} ≈ {decimal(o.perUnit)}
        </div>
      ))}
      {count > 1 && <div>Average: {decimal(value)}</div>}
      {!count && (
        <div>Borrowed: average of {borrowed.map(b => `${variable(b.j)} (${decimal(b.value)})`).join(', ')}</div>
      )}
    </>
  );
}

/** How a variable's score comes out of its pseudo-costs */
function ScoreWork({ observed, x, j }: { observed: Observations; x: number[]; j: number }) {
  const f = x[j] - Math.floor(x[j]);
  const [down, up] = [DOWN, UP].map(side => pseudoCost(observed, j, side).value);
  return (
    <>
      <strong>(f P⁻) × ((1 − f) P⁺)</strong>
      <div>({precise(f)} × {decimal(down)}) × ({precise(1 - f)} × {decimal(up)}) ≈ {decimal(score(observed, x, j))}</div>
    </>
  );
}

/** What happened when the last branching was carried out */
function report(before: State, after: State, j: number) {
  const id = before.current!;
  const { nodes, incumbent } = after.game;
  const parent = nodes[id].lp!;
  const children = nodes[id].children!.map((c, side) => {
    const { lp, status } = nodes[c];
    const name = `${variable(j)} = ${side}`;
    if (!lp) return `${name} is infeasible`;
    const fate = status === 'optimality' ? ', an integer solution' : status === 'bound' ? ', pruned by bound' : '';
    return `${name} lost ${decimal(parent.value - lp.value)}${fate}`;
  });
  const better = incumbent && incumbent.value !== before.game.incumbent?.value
    ? ` New incumbent, worth ${incumbent.value}.`
    : '';
  return `${children.join('; ')}.${better}`;
}

/** The look of a number that has an explanation behind it */
const EXPLAINED = {
  background: 'none', border: 'none', padding: 0, font: 'inherit', color: 'inherit',
  cursor: 'help', textDecoration: 'underline dotted', textUnderlineOffset: 3,
} as const;

export function PseudoCostBnB() {
  const [state, setState] = useState(start);
  const [pick, setPick] = useState<Pick | null>(null);
  const [last, setLast] = useState<{ text: string; j: number } | null>(null);
  const [misses, setMisses] = useState(0);
  const [hover, setHover] = useState<Hover | null>(null);
  const [fillScores, setFillScores] = useState(false);
  const { game, observed, current, lps } = state;

  const node = game.nodes[current ?? 0];
  const x = node.lp!.x;
  const done = current === null;
  // Cells that the last branching added an observation to
  const changed = (j: number) => last?.j === j;

  // The explanation goes just below the hovered cell
  const explain = (j: number, what: Hover['what']) => (e: SyntheticEvent<HTMLElement>) => {
    const td = e.currentTarget.closest('td')!;
    const wrapper = td.closest('[data-pseudo-costs]')!;
    setHover({ j, what, top: td.getBoundingClientRect().bottom - wrapper.getBoundingClientRect().top });
  };
  const unexplain = () => setHover(null);
  /** What a number needs in order to show its explanation */
  const explained = (j: number, what: Hover['what']) => ({
    type: 'button' as const,
    onMouseEnter: explain(j, what),
    onMouseLeave: unexplain,
    onFocus: explain(j, what),
    onBlur: unexplain,
    onClick: explain(j, what),
    'aria-describedby': hover?.j === j && hover.what === what ? 'pseudo-cost-accounting' : undefined,
    style: EXPLAINED,
  });

  function choose(j: number) {
    const right = score(observed, x, j) >= score(observed, x, bestVariable(observed, x)) - 1e-9;
    setPick({ j, right });
    setHover(null);
    if (!right) setMisses(m => m + 1);
  }

  function carryOut() {
    const after = step(state, pick!.j);
    // Branching at the root teaches us nothing new, strong branching already did
    setLast({ text: report(state, after, pick!.j), j: current === 0 ? -1 : pick!.j });
    setState(after);
    setPick(null);
  }

  function restart() {
    setState(start());
    setPick(null);
    setLast(null);
    setMisses(0);
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
      <div style={{ ...row, fontSize: '0.875em', color: 'var(--text-muted)', columnGap: 18 }}>
        <span>Incumbent: {game.incumbent ? `${point(game.incumbent.x)}, value ${game.incumbent.value}` : 'none'}</span>
        <span>LPs solved: {lps}</span>
        <span>Misses: {misses}</span>
      </div>

      {/* The table is always about the current node, so the reader can't pick another */}
      <Tree game={{ ...game, selected: current ?? -1 }} collapse={false} />

      {!done && (
        <div style={{ fontSize: '0.875em', textAlign: 'center' }}>
          <strong>Node {node.order}:</strong> {describe(game.problem, node)}<br />
          LP solution {point(x)}, value {decimal(node.lp!.value)}
        </div>
      )}

      {!done && (
        /* The explanation sits outside the scrolling box so it isn't clipped */
        <div data-pseudo-costs style={{ position: 'relative', maxWidth: '100%' }}>
          <div style={{ overflowX: 'auto' }}>
          <table style={{ borderCollapse: 'collapse', fontSize: '0.875em', margin: 0 }}>
            <caption style={{ marginBottom: 4 }}>Branching node {node.order}. Which variable?</caption>
            <thead>
              <tr>
                {['Branch on', 'Value (f)', 'P⁻', 'P⁺', 'Seen', 'Score'].map(h => <th key={h} style={cell}>{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {OBJECTIVE.map((_, j) => {
                const whole = isInteger(x[j]);
                const [down, up] = [DOWN, UP].map(side => observed[j][side].length);
                return (
                  <tr key={j} style={{ borderTop: '1px solid var(--border)', color: whole ? 'var(--text-muted)' : undefined }}>
                    <td style={cell}>
                      <button type="button" onClick={() => choose(j)} disabled={whole || pick?.right}
                        aria-pressed={pick?.j === j}>
                        {variable(j)}
                      </button>
                    </td>
                    <td style={cell}>{decimal(x[j])}</td>
                    {[DOWN, UP].map(side => {
                      const { value, count } = pseudoCost(observed, j, side);
                      return (
                        <td key={side} style={{ ...cell, background: changed(j) ? CHANGED : undefined, fontStyle: count ? undefined : 'italic' }}>
                          <button {...explained(j, side)}>
                            {decimal(value)}
                          </button>
                        </td>
                      );
                    })}
                    {/* The two counts only differ if a child was infeasible */}
                    <td style={{ ...cell, background: changed(j) ? CHANGED : undefined }}>
                      {down === up ? down : `${down} / ${up}`}
                    </td>
                    <td style={{ ...cell, fontWeight: pick && j === bestVariable(observed, x) ? 700 : 400 }}>
                      {whole ? '—' : pick || fillScores ? <button {...explained(j, 'score')}>{decimal(score(observed, x, j))}</button> : '?'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
          {hover && (
            <div role="tooltip" id="pseudo-cost-accounting" style={{
              position: 'absolute', top: hover.top + 4, left: '50%', transform: 'translateX(-50%)', zIndex: 10,
              width: 'max-content', maxWidth: 'min(340px, 100%)', display: 'flex', flexDirection: 'column', gap: 6,
              background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: 10,
              boxShadow: '0 4px 14px rgba(0, 0, 0, 0.18)', fontSize: '0.8125em', textAlign: 'left',
            }}>
              {hover.what === 'score'
                ? <ScoreWork observed={observed} x={x} j={hover.j} />
                : <Accounting observed={observed} j={hover.j} side={hover.what} />}
            </div>
          )}
        </div>
      )}

      <div aria-live="polite" style={{ fontSize: '0.9em', textAlign: 'center', maxWidth: 560, minHeight: '4.5em' }}>
        {done ? (
          <strong>
            No active nodes are left, so {point(game.incumbent!.x)} is optimal with value {game.incumbent!.value}.
            {' '}You missed {misses} {misses === 1 ? 'time' : 'times'}.
          </strong>
        ) : pick?.right ? (
          <>
            <strong>Correct.</strong> {variable(pick.j)} has the largest score.{' '}
            <button type="button" onClick={carryOut}>Branch</button>
          </>
        ) : pick ? (
          <span style={{ color: NODE_STYLES.wrong.stroke }}>
            <strong>Not quite.</strong> {variable(pick.j)} scores {decimal(score(observed, x, pick.j))}, and another
            variable scores higher. Pick again.
          </span>
        ) : (
          <span style={{ color: 'var(--text-muted)' }}>
            {last?.text ?? `We solved the root and tried out ${fractional(x).map(variable).join(', ')} with strong branching to get their first pseudo-costs.`}
            {' '}Pick the variable with the largest score.
          </span>
        )}
        {done && last && <div>{last.text}</div>}
      </div>

      <div style={{ ...row, columnGap: 18 }}>
        <label style={{ display: 'flex', gap: 4, alignItems: 'center', fontSize: '0.875em' }}>
          <input type="checkbox" checked={fillScores} onChange={e => { setFillScores(e.target.checked); setHover(null); }} />
          Fill in scores for me
        </label>
        <button type="button" onClick={restart}>Start over</button>
      </div>
    </div>
  );
}
