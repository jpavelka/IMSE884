/**
 * The branch and bound game of YourTurnBnB on Jeroslow's instance,
 *   max -y  s.t.  2(x_1 + ... + x_n) + y = n,  x binary,  y >= 0 integer,
 * with a choice of n, so the reader can watch the tree explode. Every tree for
 * n = 3, 5, 7 has 11, 39 and 139 nodes, each needing its LP solved.
 */

import { useState } from 'react';
import { BnBGame } from './YourTurnBnB';
import { decimal, type Problem } from './yourTurnRules';

const SIZES = [3, 5, 7];

const jeroslow = (n: number): Problem => ({
  lower: Array(n).fill(0),
  upper: Array(n).fill(1),
  binary: true,
  // An optimal vertex: fill the free variables, in order, until the sum is as
  // close to n/2 as the bounds allow. At most one of them ends up at a half.
  solve: (lo, hi) => {
    const sum = (v: number[]) => v.reduce((s, x) => s + x, 0);
    const target = Math.min(n / 2, sum(hi));
    let left = target - sum(lo);
    if (left < 0) return null;  // y would have to be negative
    const x = lo.map((low, j) => {
      const fill = Math.min(hi[j] - low, left);
      left -= fill;
      return low + fill;
    });
    return { value: 2 * target - n, x };
  },
  // y is whatever the x's leave over
  point: x => `x = (${x.map(decimal).join(', ')}), y = ${n - 2 * x.reduce((s, v) => s + v, 0)}`,
});

export function JeroslowBnB() {
  const [n, setN] = useState(SIZES[0]);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', fontSize: '0.9em' }}>
        <span>Size:</span>
        {SIZES.map(size => (
          <button key={size} type="button" onClick={() => setN(size)} aria-pressed={size === n}
            style={{ fontWeight: size === n ? 700 : 400 }}>
            n = {size}
          </button>
        ))}
      </div>
      {/* Changing the size starts a new game */}
      <BnBGame key={n} problem={jeroslow(n)} canFinish />
    </div>
  );
}
