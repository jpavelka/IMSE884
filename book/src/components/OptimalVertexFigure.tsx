/**
 * A step-by-step animation of the proof of "Optimality at a Vertex" on the 2D
 * running example: start at an optimal point, find a direction d that keeps the
 * tight constraints tight, check it does not change the objective, and walk until
 * a new constraint becomes tight.
 */

import { useEffect, useRef, useState } from 'react';
import { ACCENT, NORMAL, Arrow, V, type Vec2 } from './HalfspaceFigures';
import { PLOT_LABEL, Plot, STATIC_FRAME, VERTICES, value } from './PolytopeFigures';
import { useTouchActivation } from './useTouchActivation';

/** The four constraints a . x <= b of the 2D running example */
const ROWS: [a: Vec2, b: number][] = [
  [[-1, 0], 0],
  [[0, -1], 0],
  [[1, 1], 5],
  [[2, 4], 15],
];

const OBJECTIVE: Vec2 = [1, 1];
const EPS = 1e-7;
const dot2 = (u: Vec2, v: Vec2) => u[0] * v[0] + u[1] * v[1];
const slack = (i: number, x: Vec2) => ROWS[i][1] - dot2(ROWS[i][0], x);
const lerp = (u: Vec2, v: Vec2, t: number): Vec2 => [u[0] + t * (v[0] - u[0]), u[1] + t * (v[1] - u[1])];

const STEPS = [
  'Start with an optimal solution x*. The orange set is every optimal solution, and x* can be dragged anywhere along it.',
  'Look at the constraints tight at x*, drawn in bold. One tight constraint is not enough to pin x* down: its rank is less than n = 2.',
  'So there is a d ≠ 0 with A*d = 0: the direction along the tight constraint. Both x* + εd and x* − εd stay feasible for small ε.',
  'Both are feasible and x* is optimal, so c(x* ± εd) ≤ cx*. That forces cd = 0: the objective does not change along d.',
  'Walk from x* in the direction d, until a new constraint becomes tight.',
  'The new point x′ is still optimal, and its tight constraints have higher rank. Here the rank reached n, so x′ is a vertex.',
];

export function OptimalVertexProof() {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const { gestureBlocked, activate } = useTouchActivation(containerRef);
  const { p, text, unit, width, xMin, yMax } = STATIC_FRAME;

  const [pos, setPos] = useState(0.5); // where x* sits along the optimal set, 0 to 1
  const [step, setStep] = useState(0);
  const [walk, setWalk] = useState(0); // how far along d the point has gone, 0 to 1

  const c = OBJECTIVE;
  const best = Math.max(...VERTICES.map(v => value(c, v)));
  const optimal = VERTICES.filter(v => value(c, v) > best - EPS);
  const [a, b] = [optimal[0], optimal[optimal.length - 1]];
  const xStar = lerp(a, b, optimal.length === 2 ? pos : 0);

  const tightAt = (x: Vec2) => ROWS.map((_, i) => i).filter(i => Math.abs(slack(i, x)) < EPS);
  const tight = tightAt(xStar);
  // In the plane, two different tight constraints always have rank 2
  const rank = tight.length >= 2 ? 2 : 1;
  const isVertex = rank === 2;

  // The null direction of the tight row, signed to have a negative entry as in the proof
  const row = ROWS[tight[0]][0];
  let d: Vec2 = [-row[1], row[0]];
  if (d[0] >= 0 && d[1] >= 0) d = [-d[0], -d[1]];
  // The largest t keeping x* + td feasible, by the ratio test
  const tMax = isVertex ? 0 : Math.min(...ROWS.flatMap(([r], i) => (dot2(r, d) > EPS ? [slack(i, xStar) / dot2(r, d)] : [])));
  const xNew = lerp(xStar, [xStar[0] + tMax * d[0], xStar[1] + tMax * d[1]], walk);
  const dNorm = Math.hypot(...d);
  const unitD: Vec2 = [d[0] / dNorm, d[1] / dNorm];

  // Skip the steps that do not apply once x* is already a vertex
  const last = isVertex ? 1 : STEPS.length - 1;
  const shown = Math.min(step, last);

  useEffect(() => {
    if (shown !== 4) { setWalk(shown > 4 ? 1 : 0); return; }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setWalk(1); return; }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1500);
      setWalk(t * t * (3 - 2 * t));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [shown, pos]);

  const dragTo = (e: React.PointerEvent<SVGSVGElement>) => {
    if (optimal.length < 2) return;
    const box = e.currentTarget.getBoundingClientRect();
    const scale = width / box.width / unit; // the SVG may be shrunk to fit the page
    const q: Vec2 = [xMin + (e.clientX - box.left) * scale, yMax - (e.clientY - box.top) * scale];
    const along: Vec2 = [b[0] - a[0], b[1] - a[1]];
    const t = (dot2([q[0] - a[0], q[1] - a[1]], along)) / dot2(along, along);
    const clamped = Math.min(1, Math.max(0, t));
    setPos(clamped < 0.04 ? 0 : clamped > 0.96 ? 1 : clamped);
  };

  const line = (from: Vec2, to: Vec2, color: string, w: number, extra?: object) => {
    const [f, t] = [p(...from), p(...to)];
    return <line x1={f[0]} y1={f[1]} x2={t[0]} y2={t[1]} stroke={color} strokeWidth={w} strokeLinecap="round" {...extra} />;
  };

  const epsilon = 0.35;
  const [plus, minus]: Vec2[] = [
    [xStar[0] + epsilon * unitD[0], xStar[1] + epsilon * unitD[1]],
    [xStar[0] - epsilon * unitD[0], xStar[1] - epsilon * unitD[1]],
  ];

  const star = p(...xStar);
  const levelEnds = (t: number): Vec2 => [xStar[0] + t * unitD[0], xStar[1] + t * unitD[1]];

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <Plot
        view={STATIC_FRAME}
        role="group"
        aria-label={`${PLOT_LABEL} An animation of the proof that some optimal solution is a vertex.`}
        style={{ userSelect: 'none', touchAction: gestureBlocked ? 'auto' : 'none', cursor: optimal.length === 2 ? 'ew-resize' : 'default' }}
        onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); dragTo(e); }}
        onPointerMove={e => { if (dragging.current) dragTo(e); }}
        onPointerUp={() => { dragging.current = false; }}
        onPointerCancel={() => { dragging.current = false; }}
      >
        {/* Every optimal solution */}
        {optimal.length === 2 && line(a, b, NORMAL, 7, { strokeOpacity: 0.35 })}

        {/* The tight constraints at x*, in bold */}
        {shown >= 1 && (shown === 5 && !isVertex ? tightAt(xNew) : tight).map(i => {
          const [r, rhs] = ROWS[i];
          const far: Vec2[] = r[0] === 0 || r[1] === 0
            ? (r[0] === 0 ? [[-1, rhs / r[1]], [9, rhs / r[1]]] : [[rhs / r[0], -1], [rhs / r[0], 7]])
            : [[-1, (rhs + r[0]) / r[1]], [9, (rhs - 9 * r[0]) / r[1]]];
          return <g key={i}>{line(far[0], far[1], ACCENT, 4.5)}</g>;
        })}

        {/* The direction d, and the two nearby points x* ± εd */}
        {shown >= 2 && shown <= 3 && (
          <>
            <Arrow from={star} to={p(...levelEnds(1.2))} color={NORMAL} width={2.5} />
            <Arrow from={star} to={p(...levelEnds(-1.2))} color={NORMAL} width={2.5} />
            {/* Labels sit beside the arrows (the arrows lie along a tight line), on the upper side */}
            {(() => {
              const nrm: Vec2 = unitD[0] > 0 ? [unitD[1], -unitD[0]] : [-unitD[1], unitD[0]];
              const at = (t: number, off: number): Vec2 => [xStar[0] + t * unitD[0] + off * nrm[0], xStar[1] + t * unitD[1] + off * nrm[1] - 0.12];
              const [pd, md] = [at(0.85, 0.32), at(-0.85, 0.32)];
              return (
                <>
                  <text {...text(pd[0], pd[1])} fill={NORMAL} textAnchor="middle"><V name="d" /></text>
                  <text {...text(md[0], md[1])} fill={NORMAL} textAnchor="middle">−<V name="d" /></text>
                </>
              );
            })()}
          </>
        )}
        {shown === 3 && [plus, minus].map((q, i) => (
          <circle key={i} cx={p(...q)[0]} cy={p(...q)[1]} r={5} fill="#fff" stroke={NORMAL} strokeWidth={2} />
        ))}

        {/* The walk */}
        {shown >= 4 && !isVertex && (
          <>
            {line(xStar, xNew, NORMAL, 3, { strokeDasharray: '2 6' })}
            <circle cx={star[0]} cy={star[1]} r={5} fill="none" stroke="currentColor" strokeOpacity={0.6} strokeWidth={1.5} />
          </>
        )}

        <circle
          cx={shown >= 4 && !isVertex ? p(...xNew)[0] : star[0]}
          cy={shown >= 4 && !isVertex ? p(...xNew)[1] : star[1]}
          r={7}
          fill={NORMAL}
        />
        {shown < 4 || isVertex ? (
          <text {...text(xStar[0] + 0.15, xStar[1] + 0.4)}><V name="x" />*</text>
        ) : (
          shown === 5 && <text {...text(xNew[0] + 0.15, xNew[1] + 0.4)}><V name="x" />′</text>
        )}
      </Plot>
      {gestureBlocked && (
        <button type="button" className="polytope-viz-touch-overlay" onClick={activate} aria-label="Activate figure interaction">
          <span>Tap to interact</span>
        </button>
      )}
      <div className="polytope-viz-objective">
        <p style={{ minHeight: '3.2em', margin: '0.5em 0', textAlign: 'center' }} aria-live="polite">
          <strong>Step {shown + 1} of {last + 1}.</strong>{' '}
          {isVertex && shown === 1
            ? 'This x* is already a vertex: its tight constraints have rank n = 2, so there is nothing to do. Drag x* away from the end of the orange set to see the full argument.'
            : STEPS[shown]}
        </p>
        <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
          <button type="button" className="polytope-viz-reset" disabled={shown === 0} onClick={() => setStep(shown - 1)}>Back</button>
          <button type="button" className="polytope-viz-reset" disabled={shown === last} onClick={() => setStep(shown + 1)}>Next</button>
          <button type="button" className="polytope-viz-reset" onClick={() => { setStep(0); setPos(0.5); }}>Reset</button>
        </div>
      </div>
    </div>
  );
}
