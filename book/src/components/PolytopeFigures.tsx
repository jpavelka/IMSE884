/**
 * SVG pictures of the running example polytopes in R^2 and R^3, in the style of
 * HalfspaceFigures. The plain 2D one is static. The others are interactive (they
 * need a client:* directive).
 */

import { Fragment, useRef, useState, type ReactNode, type SVGProps } from 'react';
import { ACCENT, NORMAL, Arrow, Gated, Orbit, V, dot, svgStyle, type Vec2, type Vec3 } from './HalfspaceFigures';
import { useTouchActivation } from './useTouchActivation';

// ─── 2D: x_1 + x_2 <= 5, 2x_1 + 4x_2 <= 15, x >= 0 ───────────────────────────

export const VERTICES: Vec2[] = [[0, 0], [5, 0], [5 / 2, 5 / 2], [0, 15 / 4]];

/** The region of the plane a picture shows, and its size in pixels per unit */
function frame(unit: number, xMin: number, xMax: number, yMin: number, yMax: number) {
  /** World coordinates to SVG coordinates */
  const p = (x: number, y: number): Vec2 => [(x - xMin) * unit, (yMax - y) * unit];
  return {
    unit, xMin, xMax, yMin, yMax, p,
    width: (xMax - xMin) * unit,
    height: (yMax - yMin) * unit,
    toPoints: (polygon: Vec2[]) => polygon.map(([x, y]) => p(x, y)).join(' '),
    text: (x: number, y: number) => ({ x: p(x, y)[0], y: p(x, y)[1], fill: 'currentColor' }),
  };
}

export const STATIC_FRAME = frame(62, -0.8, 8.3, -0.8, 5.8);

type PlotProps = SVGProps<SVGSVGElement> & {
  view: ReturnType<typeof frame>;
  /** The polygons to shade and outline, if not the whole polytope */
  regions?: Vec2[][];
};

/** The axes, constraint lines and polytope, with anything extra drawn on top. */
export function Plot({ view, regions = [VERTICES], children, style, ...rest }: PlotProps) {
  const { p, toPoints, text, width, height, xMin, xMax, yMin, yMax } = view;
  // The two constraint lines, run out to the edges of the picture
  const lines = [
    [p(5 - yMax, yMax), p(5 - yMin, yMin)],
    [p(xMin, (15 - 2 * xMin) / 4), p(xMax, (15 - 2 * xMax) / 4)],
  ];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{ ...svgStyle, ...style }} {...rest}>
      {regions.map((region, i) => <polygon key={i} points={toPoints(region)} fill={ACCENT} fillOpacity={0.22} />)}

      <Arrow from={p(xMin, 0)} to={p(xMax, 0)} color="currentColor" width={1} />
      <Arrow from={p(0, yMin)} to={p(0, yMax)} color="currentColor" width={1} />
      {/* Ticks at each integer */}
      {[1, 2, 3, 4, 5, 6, 7].map(x => (
        <g key={x}>
          <line x1={p(x, 0)[0]} x2={p(x, 0)[0]} y1={p(x, 0)[1] - 4} y2={p(x, 0)[1] + 4} stroke="currentColor" />
          <text {...text(x, -0.35)} textAnchor="middle">{x}</text>
        </g>
      ))}
      {[1, 2, 3, 4, 5].map(y => (
        <g key={y}>
          <line y1={p(0, y)[1]} y2={p(0, y)[1]} x1={p(0, y)[0] - 4} x2={p(0, y)[0] + 4} stroke="currentColor" />
          <text {...text(-0.15, y - 0.08)} textAnchor="end">{y}</text>
        </g>
      ))}
      <text {...text(8, 0.15)}><V name="x" sub={1} /></text>
      <text {...text(0.15, 5.55)}><V name="x" sub={2} /></text>

      {lines.map(([from, to], i) => (
        <line key={i} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={ACCENT} strokeWidth={1} strokeOpacity={0.6} />
      ))}
      {regions.map((region, i) => (
        <polygon key={i} points={toPoints(region)} fill="none" stroke={ACCENT} strokeWidth={2.5} strokeLinejoin="round" />
      ))}
      <text {...text(0.45, 4.95)} fill={ACCENT}><V name="x" sub={1} /> + <V name="x" sub={2} /> = 5</text>
      <text {...text(5.3, 1.35)} fill={ACCENT}>2<V name="x" sub={1} /> + 4<V name="x" sub={2} /> = 15</text>

      {children}
    </svg>
  );
}

export const PLOT_LABEL = 'The polytope bounded by the lines x1 + x2 = 5 and 2 x1 + 4 x2 = 15 and the two axes.';

export function Polytope2d() {
  return <Plot view={STATIC_FRAME} role="img" aria-label={PLOT_LABEL} />;
}

// ─── 2D after branching on x_1 ────────────────────────────────────────────────

const LEFT_PIECE: Vec2[] = [[0, 0], [2, 0], [2, 11 / 4], [0, 15 / 4]];
const RIGHT_PIECE: Vec2[] = [[3, 0], [5, 0], [3, 2]];
/** The part of the polytope with 2 < x_1 < 3 */
const STRIP: Vec2[] = [[2, 0], [3, 0], [3, 2], [5 / 2, 5 / 2], [2, 11 / 4]];
const INTEGER_POINTS: Vec2[] = [0, 1, 2, 3, 4, 5].flatMap(x =>
  [0, 1, 2, 3].filter(y => x + y <= 5 && 2 * x + 4 * y <= 15).map((y): Vec2 => [x, y]));

export function BranchedPolytope2d() {
  const { p, toPoints, text } = STATIC_FRAME;
  const root = p(5 / 2, 5 / 2);
  return (
    <Plot
      view={STATIC_FRAME}
      regions={[LEFT_PIECE, RIGHT_PIECE]}
      role="img"
      aria-label="The polytope with the strip between x1 = 2 and x1 = 3 removed, leaving two pieces. The left piece has LP optimum (2, 11/4) with value 53, and the right piece has LP optimum (3, 2) with value 54."
    >
      <polygon points={toPoints(STRIP)} fill="currentColor" fillOpacity={0.07} />
      {[2, 3].map(x => (
        <line key={x} x1={p(x, 0)[0]} y1={p(x, 0)[1]} x2={p(x, 4.4)[0]} y2={p(x, 4.4)[1]} stroke="currentColor" strokeOpacity={0.6} strokeDasharray="5 5" />
      ))}
      <text {...text(1.9, 4.5)} textAnchor="end"><V name="x" sub={1} /> ≤ 2</text>
      <text {...text(3.1, 4.5)}><V name="x" sub={1} /> ≥ 3</text>

      {INTEGER_POINTS.map(([x, y]) => <circle key={`${x},${y}`} cx={p(x, y)[0]} cy={p(x, y)[1]} r={3.5} fill="currentColor" />)}

      {/* The optimum of the original relaxation, now cut off */}
      <circle cx={root[0]} cy={root[1]} r={5} fill="none" stroke="currentColor" strokeWidth={1.5} />

      {([[2, 11 / 4], [3, 2]] as Vec2[]).map(([x, y]) => (
        <circle key={x} cx={p(x, y)[0]} cy={p(x, y)[1]} r={6} fill={NORMAL} />
      ))}
      <text {...text(1.9, 2.3)} fill={NORMAL} textAnchor="end">(2, 11/4): 53</text>
      <text {...text(3.15, 2.35)} fill={NORMAL}>(3, 2): 54</text>
    </Plot>
  );
}

// ─── 2D with an objective ─────────────────────────────────────────────────────

export const value = (c: Vec2, [x, y]: Vec2) => c[0] * x + c[1] * y;

/** The part of a polygon satisfying c·x <= v. */
function below(polygon: Vec2[], c: Vec2, v: number): Vec2[] {
  return polygon.flatMap((from, i) => {
    const to = polygon[(i + 1) % polygon.length];
    const [d0, d1] = [value(c, from) - v, value(c, to) - v];
    const kept = d0 <= 1e-9 ? [from] : [];
    if (d0 * d1 >= -1e-12) return kept;
    const t = d0 / (d0 - d1);
    return [...kept, [from[0] + t * (to[0] - from[0]), from[1] + t * (to[1] - from[1])] as Vec2];
  });
}

/**
 * The slider's increment. Vertex values of an integer objective are all multiples
 * of it, so the optimum is always one of the stops.
 */
const STEP = 0.25;
const QUARTERS = [[1, 4], [1, 2], [3, 4]];

/** A multiple of 1/4 as a mixed fraction, such as 5 1/2. */
function Mixed({ x }: { x: number }) {
  const sign = x < -1e-9 ? '−' : '';
  const whole = Math.floor(Math.abs(x) + 1e-9);
  const rest = Math.abs(x) - whole;
  if (rest < 1e-9) return <>{sign}{whole}</>;
  const [n, d] = QUARTERS[Math.round(rest / STEP) - 1];
  return (
    <>
      {sign}{whole !== 0 && whole}
      <span style={{ fontSize: '65%', verticalAlign: '0.5em', marginLeft: whole !== 0 ? 4 : 0 }}>{n}</span>
      ⁄
      <span style={{ fontSize: '65%' }}>{d}</span>
    </>
  );
}

const START_C: Vec2 = [2, 1];
const [MIN_COEFFICIENT, MAX_COEFFICIENT] = [-4, 8];

export function ObjectiveSweep() {
  const [c, setC] = useState(START_C);
  const [level, setLevel] = useState(0); // the value v
  const { p, toPoints, text } = STATIC_FRAME;

  const values = VERTICES.map(x => value(c, x));
  const best = Math.max(...values);
  const [low, high] = [Math.floor(Math.min(...values)) - 1, Math.ceil(best) + 1];
  // With c = 0 the objective is 0 everywhere: v is frozen there and every point is optimal
  const zero = c[0] === 0 && c[1] === 0;
  const v = zero ? 0 : Math.min(high, Math.max(low, level));
  const length = Math.hypot(...c);
  const optimal = Math.abs(v - best) < 1e-9;
  const solutions = VERTICES.filter(x => value(c, x) > best - 1e-9);
  
  const changeC = (i: number, step: number) => {
    const next: Vec2 = [...c];
    next[i] = Math.max(MIN_COEFFICIENT, Math.min(MAX_COEFFICIENT, next[i] + step));
    setC(next);
  };

  const levelLine = () => {
    const along: Vec2 = [-c[1] / length, c[0] / length];
    // A long stretch of the line c·x = v; the SVG cuts it off at its edges
    const end = (t: number): Vec2 => p((c[0] * v) / length ** 2 + t * along[0], (c[1] * v) / length ** 2 + t * along[1]);
    const [from, to] = [end(-20), end(20)];
    const swept = below(VERTICES, c, v);
    return (
      <>
        {swept.length > 2 && <polygon points={toPoints(swept)} fill={NORMAL} fillOpacity={0.22} />}
        <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={NORMAL} strokeWidth={2.5} />
        {/* The optimal solutions: a point, or a whole edge */}
        {optimal && solutions.length === 2 && (
          <polyline points={toPoints(solutions)} fill="none" stroke={NORMAL} strokeWidth={6} strokeLinecap="round" />
        )}
        {optimal && solutions.length === 1 && (
          <circle cx={p(...solutions[0])[0]} cy={p(...solutions[0])[1]} r={6} fill={NORMAL} />
        )}
      </>
    );
  };

  return (
    <div>
      <Plot
        view={STATIC_FRAME}
        role="group"
        aria-label={`${PLOT_LABEL} A level line of the objective sweeps across it.`}
        style={{ userSelect: 'none' }}
      >
        {zero ? (
          <polygon points={toPoints(VERTICES)} fill={NORMAL} fillOpacity={0.55} stroke={NORMAL} strokeWidth={6} strokeLinejoin="round" />
        ) : levelLine()}
      </Plot>
      <div className="polytope-viz-objective">
        {/* The level line c·x = v, with up and down arrows on each coefficient */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, color: NORMAL, fontFamily: 'KaTeX_Main, serif', fontSize: '1.2rem' }}>
          <span style={{ marginRight: 4 }}>Objective:</span>
          {c.map((coefficient, i) => (
            <Fragment key={i}>
              {/* The sign of the second coefficient is the operator between the terms */}
              {i > 0 && <span>{coefficient < 0 ? '−' : '+'}</span>}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, minWidth: 34 }}>
                {[1, -1].map(step => {
                  const atLimit = coefficient === (step > 0 ? MAX_COEFFICIENT : MIN_COEFFICIENT);
                  return (
                    <button
                      key={step}
                      type="button"
                      className="polytope-viz-reset"
                      // the term goes between its two arrows
                      style={{ order: step > 0 ? 0 : 2, padding: '0 6px', opacity: atLimit ? 0.35 : 1 }}
                      disabled={atLimit}
                      onClick={() => changeC(i, step)}
                      aria-label={`${step > 0 ? 'Increase' : 'Decrease'} the coefficient of x${i + 1}`}
                    >
                      {step > 0 ? '▲' : '▼'}
                    </button>
                  );
                })}
                <span style={{ order: 1 }}>
                  {i === 0 && coefficient < 0 && '−'}{Math.abs(coefficient)}
                  <i style={{ fontFamily: 'KaTeX_Math, serif' }}>x</i><sub>{i + 1}</sub>
                </span>
              </div>
            </Fragment>
          ))}
          <span>=</span>
          {/* A fixed width keeps the row still while the slider moves */}
          <span style={{ position: 'relative', minWidth: 48 }}>
            <Mixed x={v} />
            {optimal && <span style={{ position: 'absolute', top: '100%', left: 0, fontSize: '0.8rem' }}>maximum</span>}
          </span>
        </div>
        <input
          className="polytope-viz-obj-slider"
          type="range"
          min={low}
          max={high}
          step={STEP}
          value={v}
          disabled={zero}
          style={{ accentColor: NORMAL }}
          onChange={e => setLevel(Number(e.target.value))}
          aria-label="Objective value"
        />
        <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
          <button type="button" className="polytope-viz-reset" onClick={() => { setC(START_C); setLevel(0); }}>Reset</button>
        </div>
      </div>
    </div>
  );
}

// ─── A ray: -x_1 + x_2 <= 2, x_1 - 2x_2 <= 2, x_1 + x_2 >= 2 ──────────────────

const RAY_FRAME = frame(62, -0.8, 8.3, -0.8, 6.3);
const DIRECTION: Vec2 = [3, 2];
const START: Vec2 = [2, 1.5];
/** The part of P in the picture, counterclockwise and just inside the edges: where x can be */
const DRAG_REGION: Vec2[] = [[0, 2], [2, 0], [8.2, 3.1], [8.2, 6.2], [4.2, 6.2]];
/** The slider's range. Far from the origin, the arrow runs out of the picture, which is fine. */
const T_MAX = 3;
const KEY_STEPS: Record<string, Vec2> = {
  ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowDown: [0, -0.25], ArrowUp: [0, 0.25],
};

/** The point of a convex polygon (counterclockwise) closest to q. */
function closestIn(polygon: Vec2[], q: Vec2): Vec2 {
  const edges = polygon.map((from, i) => {
    const to = polygon[(i + 1) % polygon.length];
    return { from, along: [to[0] - from[0], to[1] - from[1]] as Vec2 };
  });
  const inside = edges.every(({ from, along }) => along[0] * (q[1] - from[1]) - along[1] * (q[0] - from[0]) >= 0);
  if (inside) return q;
  const onEdges = edges.map(({ from, along }): Vec2 => {
    const t = Math.max(0, Math.min(1, ((q[0] - from[0]) * along[0] + (q[1] - from[1]) * along[1]) / (along[0] ** 2 + along[1] ** 2)));
    return [from[0] + t * along[0], from[1] + t * along[1]];
  });
  const distance = ([x, y]: Vec2) => Math.hypot(x - q[0], y - q[1]);
  return onEdges.reduce((best, point) => (distance(point) < distance(best) ? point : best));
}

/** The unbounded polyhedron P with the axes */
function RayBackground() {
  const { p, toPoints, text, xMin, xMax, yMin, yMax } = RAY_FRAME;
  // The boundary, run out to the edges of the picture where P is unbounded
  const boundary: Vec2[] = [[4.3, 6.3], [0, 2], [2, 0], [8.3, 3.15]];
  return (
    <>
      <polygon points={toPoints([...boundary, [8.3, 6.3]])} fill={ACCENT} fillOpacity={0.22} />

      <Arrow from={p(xMin, 0)} to={p(xMax, 0)} color="currentColor" width={1} />
      <Arrow from={p(0, yMin)} to={p(0, yMax)} color="currentColor" width={1} />
      {/* Ticks at each integer */}
      {[1, 2, 3, 4, 5, 6, 7].map(x => (
        <g key={x}>
          <line x1={p(x, 0)[0]} x2={p(x, 0)[0]} y1={p(x, 0)[1] - 4} y2={p(x, 0)[1] + 4} stroke="currentColor" />
          <text {...text(x, -0.35)} textAnchor="middle">{x}</text>
        </g>
      ))}
      {[1, 2, 3, 4, 5].map(y => (
        <g key={y}>
          <line y1={p(0, y)[1]} y2={p(0, y)[1]} x1={p(0, y)[0] - 4} x2={p(0, y)[0] + 4} stroke="currentColor" />
          <text {...text(-0.15, y - 0.08)} textAnchor="end">{y}</text>
        </g>
      ))}
      <text {...text(8, 0.15)}><V name="x" sub={1} /></text>
      <text {...text(0.15, 6.05)}><V name="x" sub={2} /></text>

      <polyline points={toPoints(boundary)} fill="none" stroke={ACCENT} strokeWidth={2.5} strokeLinejoin="round" />
      <text {...text(6.6, 4.1)} fill={ACCENT}><V name="P" /></text>
    </>
  );
}

export function PolyhedronRay() {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [x, setX] = useState(START);
  const [t, setT] = useState(1);
  const { gestureBlocked, activate } = useTouchActivation(containerRef);
  const { p, toPoints, text, unit, width, height, xMin, xMax, yMin, yMax } = RAY_FRAME;

  const from = p(...x);
  const tip = p(x[0] + t * DIRECTION[0], x[1] + t * DIRECTION[1]);

  const dragTo = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = width / box.width / unit; // the SVG may be shrunk to fit the page
    setX(closestIn(DRAG_REGION, [xMin + (e.clientX - box.left) * scale, yMax - (e.clientY - box.top) * scale]));
  };

  const stop = () => { dragging.current = false; };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <Gated blocked={gestureBlocked} activate={activate}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          style={{ ...svgStyle, userSelect: 'none', touchAction: gestureBlocked ? 'auto' : 'none', cursor: 'crosshair' }}
          role="group"
          aria-label="An unbounded polyhedron P. The ray from a point x of P in the direction r never leaves P."
          onPointerDown={e => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragTo(e);
          }}
          onPointerMove={e => { if (dragging.current) dragTo(e); }}
          onPointerUp={stop}
          onPointerCancel={stop}
        >
          <RayBackground />

          {/* Shorter than its head, the arrow is left out */}
          {t > 0.05 && <Arrow from={from} to={tip} color={NORMAL} width={2.5} />}
          <circle
            cx={from[0]}
            cy={from[1]}
            r={7}
            fill={NORMAL}
            style={{ cursor: 'grab' }}
            tabIndex={0}
            role="button"
            aria-label="The point x. Use the arrow keys to move it."
            onKeyDown={e => {
              const step = KEY_STEPS[e.key];
              if (!step) return;
              e.preventDefault();
              setX(closestIn(DRAG_REGION, [x[0] + step[0], x[1] + step[1]]));
            }}
          />
          {/* Flipped to the left of the point at the right edge, where it would be cut off */}
          <text x={from[0] + (x[0] > 7.8 ? -8 : 8)} y={from[1] + 18} textAnchor={x[0] > 7.8 ? 'end' : 'start'} fill="currentColor"><V name="x" /></text>
          {/* Too close to x, the label would sit on top of it */}
          {t > 0.2 && (
            <text x={tip[0] - 8} y={tip[1] - 8} textAnchor="end" fill="currentColor"><V name="x" /> + <V name="t" /><V name="r" /></text>
          )}

          {/* The direction itself, drawn off to the side */}
          <Arrow from={p(5.8, 0.4)} to={p(5.8 + DIRECTION[0] / 3, 0.4 + DIRECTION[1] / 3)} color={NORMAL} width={2.5} />
          <text {...text(6.55, 0.6)} fill={NORMAL}><V name="r" /> = (3, 2)</text>
        </svg>
      </Gated>
      <div className="polytope-viz-objective">
        {/* A fixed width keeps the row still while the slider moves */}
        <div style={{ fontFamily: 'KaTeX_Main, serif', fontSize: '1.2rem', minWidth: 90 }}>
          <i style={{ fontFamily: 'KaTeX_Math, serif' }}>t</i> = {t.toFixed(2)}
        </div>
        <input
          className="polytope-viz-obj-slider"
          type="range"
          min={0}
          max={T_MAX}
          step={0.05}
          value={t}
          style={{ accentColor: NORMAL }}
          onChange={e => setT(Number(e.target.value))}
          aria-label="The multiple t of r added to x"
        />
        <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
          <button type="button" className="polytope-viz-reset" onClick={() => { setX(START); setT(1); }}>Reset</button>
        </div>
      </div>
    </div>
  );
}

// ─── Writing a point in terms of vertices and rays ────────────────────────────

/** The spacing of the points that can be picked. Coarse enough that the weights are simple fractions. */
const GRID = 0.25;

/** The grid points of a region, given by its test and the largest coordinates shown */
function gridPoints(xMax: number, yMax: number, inside: (x: number, y: number) => boolean): Vec2[] {
  const steps = (max: number) => Array.from({ length: Math.floor(max / GRID) + 1 }, (_, i) => i * GRID);
  return steps(xMax).flatMap(x => steps(yMax).filter(y => inside(x, y)).map((y): Vec2 => [x, y]));
}

/** A point picked by clicking, dragging or the arrow keys, always one of `points`. */
function usePickedPoint(view: ReturnType<typeof frame>, points: Vec2[], start: Vec2) {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const [x, setX] = useState(start);
  const touch = useTouchActivation(containerRef);

  const moveTo = ([a, b]: Vec2) => {
    const distance = ([c, d]: Vec2) => Math.hypot(c - a, d - b);
    setX(points.reduce((best, point) => (distance(point) < distance(best) ? point : best)));
  };

  const dragTo = (e: React.PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const scale = view.width / box.width / view.unit; // the SVG may be shrunk to fit the page
    moveTo([view.xMin + (e.clientX - box.left) * scale, view.yMax - (e.clientY - box.top) * scale]);
  };

  const stop = () => { dragging.current = false; };

  const svgProps: SVGProps<SVGSVGElement> = {
    role: 'group',
    style: { userSelect: 'none', touchAction: touch.gestureBlocked ? 'auto' : 'none', cursor: 'crosshair' },
    onPointerDown: e => {
      dragging.current = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragTo(e);
    },
    onPointerMove: e => { if (dragging.current) dragTo(e); },
    onPointerUp: stop,
    onPointerCancel: stop,
  };

  const [px, py] = view.p(...x);
  const dot = (
    <circle
      cx={px}
      cy={py}
      r={6}
      fill="currentColor"
      style={{ cursor: 'grab' }}
      tabIndex={0}
      role="button"
      aria-label={`The point x = (${x[0]}, ${x[1]}). Use the arrow keys to move it.`}
      onKeyDown={e => {
        const step = KEY_STEPS[e.key];
        if (!step) return;
        e.preventDefault();
        moveTo([x[0] + step[0], x[1] + step[1]]);
      }}
    />
  );

  return { x, containerRef, svgProps, dot, reset: () => setX(start), ...touch };
}

/** A nonnegative rational with a small denominator, as a whole number or a stacked fraction */
function Fraction({ value }: { value: number }) {
  let d = 1;
  while (d < 240 && Math.abs(value * d - Math.round(value * d)) > 1e-7) d++;
  const n = Math.round(value * d);
  if (d === 1) return <>{n}</>;
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', verticalAlign: 'middle', fontSize: '75%', lineHeight: 1.15 }}>
      <span style={{ borderBottom: '1px solid currentColor', padding: '0 2px' }}>{n}</span>
      <span>{d}</span>
    </span>
  );
}

/** A weight times a vertex or ray, such as 3/10 (5, 0) */
interface Term {
  weight: number;
  vector: Vec2;
  name: 'v' | 'r';
  index: number;
}

const vector = ([a, b]: Vec2) => `(${a}, ${b})`.replace(/-/g, '−');

/** x = the sum of the terms, first by name and then in numbers. Terms of weight 0 are left out. */
function Combination({ x, terms }: { x: Vec2; terms: Term[] }) {
  const used = terms.filter(term => term.weight > 1e-9);
  const row = (symbolic: boolean) => (
    <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 6, minHeight: 38 }}>
      <span style={{ visibility: symbolic ? 'visible' : 'hidden' }}><i style={{ fontFamily: 'KaTeX_Math, serif' }}>x</i></span>
      <span>=</span>
      {used.map((term, i) => (
        <Fragment key={`${term.name}${term.index}`}>
          {i > 0 && <span>+</span>}
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: term.name === 'r' ? NORMAL : undefined }}>
            <Fraction value={term.weight} />
            {symbolic ? (
              <span><i style={{ fontFamily: 'KaTeX_Math, serif' }}>{term.name}</i><sup>{term.index}</sup></span>
            ) : <span>{vector(term.vector)}</span>}
          </span>
        </Fragment>
      ))}
      {!symbolic && <><span>=</span><span>{vector(x)}</span></>}
    </div>
  );
  return (
    <div aria-live="polite" style={{ fontFamily: 'KaTeX_Main, serif', fontSize: '1.15rem', width: '100%' }}>
      {row(true)}
      {row(false)}
    </div>
  );
}

function PickerFooter({ reset, x, terms }: { reset: () => void; x: Vec2; terms: Term[] }) {
  return (
    <div className="polytope-viz-objective">
      <Combination x={x} terms={terms} />
      <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
        <button type="button" className="polytope-viz-reset" onClick={reset}>Reset</button>
      </div>
    </div>
  );
}

// ─── A convex combination of the polytope's vertices ──────────────────────────

const POLYTOPE_POINTS = gridPoints(5, 4, (x, y) => x + y <= 5 && 2 * x + 4 * y <= 15);

/** Where each vertex's label goes */
const VERTEX_LABELS: { at: Vec2; anchor: 'start' | 'end' }[] = [
  { at: [-0.12, -0.42], anchor: 'end' },
  { at: [5.1, 0.18], anchor: 'start' },
  { at: [2.6, 2.65], anchor: 'start' },
  { at: [0.12, 3.95], anchor: 'start' },
];

/** The weights writing x as a convex combination of the corners of a triangle */
function barycentric([a, b, c]: Vec2[], x: Vec2): number[] {
  const area = (u: Vec2, v: Vec2, w: Vec2) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  return [area(x, b, c), area(a, x, c), area(a, b, x)].map(part => part / area(a, b, c));
}

export function ConvexCombination() {
  const picked = usePickedPoint(STATIC_FRAME, POLYTOPE_POINTS, [2, 1.5]);
  const { x } = picked;
  const { p, text } = STATIC_FRAME;

  // The diagonal from the origin to (5/2, 5/2) cuts the polytope into two triangles
  const corners = x[1] <= x[0] ? [0, 1, 2] : [0, 2, 3];
  const triangle = corners.map(i => VERTICES[i]);
  const weights = barycentric(triangle, x);
  const terms = corners.map((i, k): Term => ({ weight: weights[k], vector: VERTICES[i], name: 'v', index: i + 1 }));
  const weightOf = (i: number) => terms.find(term => term.index === i + 1)?.weight ?? 0;

  return (
    <div ref={picked.containerRef} style={{ position: 'relative' }}>
      <Gated blocked={picked.gestureBlocked} activate={picked.activate}>
        <Plot view={STATIC_FRAME} aria-label={`${PLOT_LABEL} Pick a point to write it as a convex combination of the vertices.`} {...picked.svgProps} style={picked.svgProps.style}>
          {VERTICES.map((v, i) => {
            const [cx, cy] = p(...v);
            const { at, anchor } = VERTEX_LABELS[i];
            const weight = weightOf(i);
            return (
              <g key={i}>
                {weight > 1e-9 && <line x1={cx} y1={cy} x2={p(...x)[0]} y2={p(...x)[1]} stroke={NORMAL} />}
                {/* The bigger the weight, the bigger the dot */}
                <circle cx={cx} cy={cy} r={4 + 8 * Math.sqrt(weight)} fill={weight > 1e-9 ? NORMAL : ACCENT} />
                <text {...text(...at)} textAnchor={anchor}><V name="v" /><tspan fontSize="70%" dy="-6">{i + 1}</tspan></text>
              </g>
            );
          })}
          {picked.dot}
        </Plot>
      </Gated>
      <PickerFooter {...picked} terms={terms} />
    </div>
  );
}

// ─── Vertices plus rays, for the unbounded polyhedron ─────────────────────────

const V1: Vec2 = [0, 2];
const V2: Vec2 = [2, 0];
const R1: Vec2 = [1, 1];
const R2: Vec2 = [2, 1];

const POLYHEDRON_POINTS = gridPoints(8, 6, (x, y) => -x + y <= 2 && x - 2 * y <= 2 && x + y >= 2);

export function VerticesAndRays() {
  const picked = usePickedPoint(RAY_FRAME, POLYHEDRON_POINTS, [6, 3]);
  const [a, b] = picked.x;
  const { p, text, width, height } = RAY_FRAME;

  // P is cut along the ray from v2 in the direction r1. Above the cut is the segment
  // [v1, v2] swept along r1; below it is the cone at v2.
  const inCone = a - b > 2;
  const lambda2 = inCone ? 1 : (a - b + 2) / 4;
  const mu1 = inCone ? 2 * b - a + 2 : (a + b - 2) / 2;
  const mu2 = inCone ? a - b - 2 : 0;
  const terms: Term[] = [
    { weight: 1 - lambda2, vector: V1, name: 'v', index: 1 },
    { weight: lambda2, vector: V2, name: 'v', index: 2 },
    { weight: mu1, vector: R1, name: 'r', index: 1 },
    { weight: mu2, vector: R2, name: 'r', index: 2 },
  ];

  // The path to x: the point of the segment, then along r1, then along r2
  const start: Vec2 = [2 * lambda2, 2 - 2 * lambda2];
  const corner: Vec2 = [start[0] + mu1 * R1[0], start[1] + mu1 * R1[1]];

  const name = (symbol: string, index: number) => (
    <><V name={symbol} /><tspan fontSize="70%" dy="-6">{index}</tspan></>
  );

  return (
    <div ref={picked.containerRef} style={{ position: 'relative' }}>
      <Gated blocked={picked.gestureBlocked} activate={picked.activate}>
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          aria-label="An unbounded polyhedron P. Pick a point to write it in terms of the two vertices and two rays."
          {...picked.svgProps}
          style={{ ...svgStyle, ...picked.svgProps.style }}
        >
          <RayBackground />
          <line x1={p(...V1)[0]} y1={p(...V1)[1]} x2={p(...V2)[0]} y2={p(...V2)[1]} stroke={ACCENT} strokeDasharray="4 4" />

          {/* The two rays, drawn along the unbounded edges */}
          <Arrow from={p(...V1)} to={p(V1[0] + R1[0], V1[1] + R1[1])} color={NORMAL} width={2.5} />
          <Arrow from={p(...V2)} to={p(V2[0] + R2[0], V2[1] + R2[1])} color={NORMAL} width={2.5} />
          <text {...text(0.4, 3.05)} textAnchor="end" fill={NORMAL}>{name('r', 1)}</text>
          <text {...text(3.4, 0.4)} fill={NORMAL}>{name('r', 2)}</text>

          {[V1, V2].map((v, i) => {
            const weight = terms[i].weight;
            return <circle key={i} cx={p(...v)[0]} cy={p(...v)[1]} r={4 + 8 * Math.sqrt(weight)} fill={weight > 1e-9 ? NORMAL : ACCENT} />;
          })}
          <text {...text(0.3, 1.9)}>{name('v', 1)}</text>
          <text {...text(2.0, 0.5)}>{name('v', 2)}</text>

          {mu1 > 1e-9 && <Arrow from={p(...start)} to={p(...corner)} color={NORMAL} width={2.5} />}
          {mu2 > 1e-9 && <Arrow from={p(...corner)} to={p(...picked.x)} color={NORMAL} width={2.5} />}
          {/* The convex combination of the vertices, where the path starts */}
          <circle cx={p(...start)[0]} cy={p(...start)[1]} r={4} fill={NORMAL} />
          {picked.dot}
        </svg>
      </Gated>
      <PickerFooter {...picked} terms={terms} />
    </div>
  );
}

// ─── 3D: x_1 + x_3 <= 5, 2x_2 + x_3 <= 8, x_1 + 3x_3 <= 9, x_1 + 2x_2 + 2x_3 <= 10, x >= 0 ───

/** The constraints a·x <= beta, so each a is the outward normal of a face */
export const CONSTRAINTS: [a: Vec3, beta: number][] = [
  [[-1, 0, 0], 0],
  [[0, -1, 0], 0],
  [[0, 0, -1], 0],
  [[1, 0, 1], 5],
  [[0, 2, 1], 8],
  [[1, 0, 3], 9],
  [[1, 2, 2], 10],
];

const CORNERS: Vec3[] = [
  [0, 0, 0], [5, 0, 0], [0, 4, 0], [0, 0, 3], [5, 5 / 2, 0],
  [2, 4, 0], [3, 0, 2], [3, 3 / 2, 2], [0, 2, 3], [0, 3, 2],
];

const minus = (u: Vec3, v: Vec3) => u.map((x, i) => x - v[i]) as Vec3;
const cross = ([a, b, c]: Vec3, [d, e, f]: Vec3): Vec3 => [b * f - c * e, c * d - a * f, a * e - b * d];

/** Each face: the corners where its constraint is tight, in order around it */
export const FACES = CONSTRAINTS.map(([normal, beta]) => {
  const corners = CORNERS.filter(v => Math.abs(dot(normal, v) - beta) < 1e-9);
  const centre = [0, 1, 2].map(i => corners.reduce((sum, v) => sum + v[i], 0) / corners.length) as Vec3;
  const e1 = minus(corners[0], centre);
  const e2 = cross(normal, e1);
  const angle = (v: Vec3) => {
    const d = minus(v, centre);
    return Math.atan2(dot(d, e2) / Math.hypot(...e2), dot(d, e1) / Math.hypot(...e1));
  };
  return { normal, corners: corners.sort((u, v) => angle(u) - angle(v)) };
});

/** How far the polytope reaches along each axis */
export const EXTENT = [0, 1, 2].map(i => Math.max(...CORNERS.map(v => v[i]))) as Vec3;

export function Polytope3d() {
  return (
    <Orbit
      centre={EXTENT.map(x => x / 2) as Vec3}
      zoom={46}
      label="A polytope with seven faces, bounded by four slanted planes and the three coordinate planes. Drag to rotate."
    >
      {({ toViewer, project }) => {
        const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
        const [front, back] = [true, false].map(side => FACES.filter(f => (dot(f.normal, toViewer) > 0) === side));
        return (
          <>
            {/* Axes, from where they leave the polytope */}
            {EXTENT.map((length, i) => {
              const at = (t: number) => project([0, 1, 2].map(j => (j === i ? t : 0)) as Vec3);
              return (
                <g key={i}>
                  <Arrow from={at(length)} to={at(length + 1.3)} color="currentColor" width={1} />
                  <text x={at(length + 1.75)[0]} y={at(length + 1.75)[1] + 5} textAnchor="middle" fill="currentColor"><V name="x" sub={i + 1} /></text>
                </g>
              );
            })}

            {/* Hidden edges are dashed */}
            {back.map((f, i) => (
              <polygon key={i} points={toPoints(f.corners)} fill="none" stroke={ACCENT} strokeDasharray="4 4" />
            ))}
            {front.map((f, i) => (
              <polygon key={i} points={toPoints(f.corners)} fill={ACCENT} fillOpacity={0.22} stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />
            ))}
          </>
        );
      }}
    </Orbit>
  );
}

// ─── The simplex method on the 3D polytope ────────────────────────────────────
//
// Standard form adds a slack s_i = b_i - a_i·x to each of the four slanted constraints. A
// vertex is a basic feasible solution: three of the seven variables (x_1, x_2, x_3, s_1..s_4)
// are zero (the nonbasic ones) and the other four (the basis) are determined by them.

const SLANTED = CONSTRAINTS.slice(3);
const VAR_NAMES = ['x₁', 'x₂', 'x₃', 's₁', 's₂', 's₃', 's₄'];
const SIMPLEX_OBJECTIVE: Vec3 = [2, 1, 3];

/** The vertices visited by the simplex method for max 2x₁ + x₂ + 3x₃, with the pivot that leaves each one */
const SIMPLEX_PATH: { at: Vec3; basis: number[]; entering?: number; leaving?: number }[] = [
  { at: [0, 0, 0], basis: [3, 4, 5, 6], entering: 2, leaving: 5 },
  { at: [0, 0, 3], basis: [3, 4, 2, 6], entering: 0, leaving: 3 },
  { at: [3, 0, 2], basis: [0, 4, 2, 6], entering: 1, leaving: 6 },
  { at: [3, 3 / 2, 2], basis: [0, 4, 2, 1] },
];


function fraction(x: number): string {
  if (Number.isInteger(x)) return String(x);
  for (const d of [2, 3, 4]) if (Number.isInteger(x * d)) return `${x * d}/${d}`;
  return x.toFixed(2);
}

const entries = (values: number[]) => `(${values.map(fraction).join(', ')})`;


// Exact rational arithmetic, so the tableaux print as fractions
type Q = [n: number, d: number];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
const q = (n: number, d = 1): Q => { const g = gcd(n, d) * Math.sign(d); return [n / g, d / g]; };
const qsub = ([a, b]: Q, [c, d]: Q) => q(a * d - c * b, b * d);
const qmulQ = ([a, b]: Q, [c, d]: Q) => q(a * c, b * d);
const qdiv = ([a, b]: Q, [c, d]: Q) => q(a * d, b * c);
const qText = ([n, d]: Q) => (d === 1 ? String(n) : `${n}/${d}`).replace('-', '−');

/** Rows of [x₁ x₂ x₃ s₁ s₂ s₃ s₄ | rhs]; the last row is the objective row [−c 0 | value] */
type Tableau = Q[][];

const TABLEAUX: Tableau[] = (() => {
  const rows: Tableau = SLANTED.map(([a, beta], i) => [
    ...a.map(x => q(x)), ...[0, 1, 2, 3].map(j => q(+(i === j))), q(beta),
  ]);
  rows.push([...SIMPLEX_OBJECTIVE.map(c => q(-c)), ...[0, 0, 0, 0].map(() => q(0)), q(0)]);
  const all = [rows];
  SIMPLEX_PATH.slice(0, -1).forEach(({ basis, entering, leaving }) => {
    const prev = all[all.length - 1];
    const r = basis.indexOf(leaving!);
    const pivotRow = prev[r].map(x => qdiv(x, prev[r][entering!]));
    all.push(prev.map((row, i) => (i === r ? pivotRow : row.map((x, j) => qsub(x, qmulQ(row[entering!], pivotRow[j]))))));
  });
  return all;
})();

export function SimplexPath() {
  const [step, setStep] = useState(0);
  const current = SIMPLEX_PATH[step];
  const last = step === SIMPLEX_PATH.length - 1;
  const objective = dot(SIMPLEX_OBJECTIVE, current.at);
  const tableau = TABLEAUX[step];

  return (
    <div>
      <Orbit
        centre={EXTENT.map(x => x / 2) as Vec3}
        zoom={46}
        label="The polytope with the path the simplex method takes along its edges. Drag to rotate."
      >
        {({ toViewer, project }) => {
          const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
          const [front, back] = [true, false].map(side => FACES.filter(f => (dot(f.normal, toViewer) > 0) === side));
          const spot = (v: Vec3) => project(v);
          return (
            <>
              {EXTENT.map((length, i) => {
                const at = (t: number) => project([0, 1, 2].map(j => (j === i ? t : 0)) as Vec3);
                return (
                  <g key={i}>
                    <Arrow from={at(length)} to={at(length + 1.3)} color="currentColor" width={1} />
                    <text x={at(length + 1.75)[0]} y={at(length + 1.75)[1] + 5} textAnchor="middle" fill="currentColor"><V name="x" sub={i + 1} /></text>
                  </g>
                );
              })}

              {back.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill="none" stroke={ACCENT} strokeDasharray="4 4" />
              ))}
              {front.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill={ACCENT} fillOpacity={0.22} stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />
              ))}

              {/* The edges walked so far */}
              {SIMPLEX_PATH.slice(1, step + 1).map(({ at }, i) => (
                <Arrow key={i} from={spot(SIMPLEX_PATH[i].at)} to={spot(at)} color={NORMAL} width={3.5} />
              ))}
              {/* A short arrow from the current vertex in the direction of the next one */}
              {step < SIMPLEX_PATH.length - 1 && (() => {
                const [from, next] = [current.at, SIMPLEX_PATH[step + 1].at];
                const tip = from.map((x, i) => x + 0.55 * (next[i] - x)) as Vec3;
                return (
                  <g opacity={0.55}>
                    <Arrow from={spot(from)} to={spot(tip)} color={NORMAL} width={3} />
                  </g>
                );
              })()}
              {/* Only the vertices visited so far */}
              {SIMPLEX_PATH.slice(0, step + 1).map(({ at }, i) => (
                <circle key={i} cx={spot(at)[0]} cy={spot(at)[1]} r={i === step ? 8 : 4} fill={NORMAL} />
              ))}
            </>
          );
        }}
      </Orbit>

      <div className="polytope-viz-objective" style={{ fontFamily: 'KaTeX_Main, serif', fontSize: '1.05rem' }}>
        <div style={{ color: NORMAL }}>
          Maximize 2<i>x</i><sub>1</sub> + <i>x</i><sub>2</sub> + 3<i>x</i><sub>3</sub>
        </div>
        <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
          <button type="button" className="polytope-viz-reset" disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
          <span>Step {step} of {SIMPLEX_PATH.length - 1}</span>
          <button type="button" className="polytope-viz-reset" disabled={last} onClick={() => setStep(step + 1)}>Pivot</button>
        </div>
        <div style={{ fontSize: '0.9rem' }}>
          Vertex {entries(current.at)}, objective value {fraction(objective)}
        </div>
        <table style={{ borderCollapse: 'collapse', textAlign: 'center', margin: '0.25rem 0', fontSize: '0.95rem' }}>
          <thead>
            <tr>
              <th />
              {VAR_NAMES.map((name, j) => (
                <th key={j} style={{ padding: '0 0.45rem', fontWeight: 400, color: j === current.entering ? NORMAL : 'inherit' }}>{name}</th>
              ))}
              <th style={{ padding: '0 0.45rem', fontWeight: 400, borderLeft: '1px solid var(--border)' }}>RHS</th>
              <th style={{ padding: '0 0.45rem', fontWeight: 400, color: 'var(--text-muted)' }}>{last ? '' : 'ratio'}</th>
            </tr>
          </thead>
          <tbody>
            {tableau.map((row, i) => {
              const isObjective = i === tableau.length - 1;
              const ratio = !isObjective && !last && row[current.entering!][0] > 0 ? qdiv(row[7], row[current.entering!]) : null;
              const leavingRow = !isObjective && !last && current.basis[i] === current.leaving;
              return (
                <tr key={i} style={{ borderTop: isObjective ? '2px solid var(--border)' : undefined, background: leavingRow ? 'rgba(232, 89, 12, 0.10)' : undefined }}>
                  <th style={{ padding: '0 0.45rem', fontWeight: 400, textAlign: 'right' }}>{isObjective ? <i>z</i> : VAR_NAMES[current.basis[i]]}</th>
                  {row.slice(0, 7).map((x, j) => (
                    <td
                      key={j}
                      style={{
                        padding: '0.05rem 0.45rem',
                        background: j === current.entering && !last ? 'rgba(232, 89, 12, 0.10)' : undefined,
                        outline: leavingRow && j === current.entering ? `2px solid ${NORMAL}` : undefined,
                        fontWeight: leavingRow && j === current.entering ? 700 : 400,
                        boxShadow: j === current.basis[i] && !isObjective ? `inset 0 0 0 1.5px ${ACCENT}` : undefined,
                      }}
                    >
                      {qText(x)}
                    </td>
                  ))}
                  <td style={{ padding: '0.05rem 0.45rem', borderLeft: '1px solid var(--border)' }}>{qText(row[7])}</td>
                  <td style={{ padding: '0.05rem 0.45rem', color: 'var(--text-muted)' }}>{ratio ? qText(ratio) : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div style={{ fontSize: '0.9rem', minHeight: '1.4em', color: 'var(--text-muted)' }}>
          {last
            ? 'No nonbasic variable improves the objective: this vertex is optimal.'
            : <>Next: <b>{VAR_NAMES[current.entering!]}</b> enters the basis, <b>{VAR_NAMES[current.leaving!]}</b> leaves.</>}
        </div>
      </div>
    </div>
  );
}
