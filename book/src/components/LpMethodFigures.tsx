/**
 * The interior-point method on the 3D running example: the central path of the
 * log barrier, and the constraints that turn out to be active along it.
 * Interactive (needs a client:* directive).
 */

import { useMemo, useState } from 'react';
import { ACCENT, NORMAL, Arrow, Orbit, V, dot, svgStyle, type Vec3 } from './HalfspaceFigures';
import { CONSTRAINTS, EXTENT, FACES } from './PolytopeFigures';
import { OBJECTIVE, centralPath, slacks, value, vertexOf } from './lpMethodsMath';

const MU_HIGH = 30;
const MU_LOW = 1e-3;
const COUNT = 60;

// Nearly side on, with the x_1 x_3 plane at the back, so that the bends of the path show
const START = { azimuth: (75 * Math.PI) / 180, elevation: (15 * Math.PI) / 180 };

const NAMES = ['x₁ ≥ 0', 'x₂ ≥ 0', 'x₃ ≥ 0', 'x₁ + x₃ ≤ 5', '2x₂ + x₃ ≤ 8', 'x₁ + 3x₃ ≤ 9', 'x₁ + 2x₂ + 2x₃ ≤ 10'];

const fixed = (x: number) => (Math.abs(x) < 5e-4 ? '0' : x.toFixed(3));
const shown = (x: Vec3) => `(${x.map(fixed).join(', ')})`;

export function InteriorPath3d() {
  const path = useMemo(() => centralPath(MU_HIGH, MU_LOW, COUNT), []);
  const [k, setK] = useState(0);
  const [crossed, setCrossed] = useState(false);
  const { mu, x } = path[k];

  const s = slacks(x);
  // The dual estimate of constraint i on the central path is y_i = mu / s_i.
  // A constraint is guessed active when its slack is the smaller of the two.
  const dual = s.map(si => mu / si);
  const active = s.map((si, i) => si < dual[i]);
  const guess = active.flatMap((a, i) => (a ? [i] : []));
  const vertex = vertexOf(guess);
  const shownPoint = crossed && vertex ? vertex : x;

  return (
    <div>
      <Orbit
        // Aimed above the middle, which moves the drawing down, clear of the touch overlay's pill
        centre={[EXTENT[0] / 2, EXTENT[1] / 2, EXTENT[2] / 2 + 0.7]}
        zoom={44}
        start={START}
        label="The 3D polytope with the central path of the log barrier, running through its interior from the middle to the optimal vertex. Drag to rotate."
      >
        {({ toViewer, project }) => {
          const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
          const [front, back] = [true, false].map(side => FACES.filter(f => (dot(f.normal, toViewer) > 0) === side));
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

              {/* The central path, and the part of it travelled so far */}
              <polyline points={toPoints(path.map(q => q.x))} fill="none" stroke={NORMAL} strokeOpacity={0.35} strokeWidth={2} />
              <polyline points={toPoints(path.slice(0, k + 1).map(q => q.x))} fill="none" stroke={NORMAL} strokeWidth={3.5} />
              {crossed && vertex && <Arrow from={project(x)} to={project(vertex)} color={NORMAL} width={3} />}
              <circle cx={project(shownPoint)[0]} cy={project(shownPoint)[1]} r={7} fill={NORMAL} />
            </>
          );
        }}
      </Orbit>

      <div className="polytope-viz-objective" style={{ fontFamily: 'KaTeX_Main, serif', fontSize: '1.05rem' }}>
        <div style={{ color: NORMAL }}>
          Maximize {OBJECTIVE[0]}<i>x</i><sub>1</sub> + <i>x</i><sub>2</sub> + {OBJECTIVE[2]}<i>x</i><sub>3</sub>
        </div>
        <div>
          <i>μ</i> = {mu.toPrecision(2)}, point {shown(shownPoint)}, objective {value(shownPoint).toFixed(3)}
        </div>
        <input
          className="polytope-viz-obj-slider"
          type="range"
          min={0}
          max={COUNT - 1}
          step={1}
          value={k}
          style={{ accentColor: NORMAL }}
          onChange={e => { setK(Number(e.target.value)); setCrossed(false); }}
          aria-label="The barrier weight mu, decreasing from left to right"
        />
        <table style={{ borderCollapse: 'collapse', margin: '0.5rem auto', fontSize: '0.9rem', textAlign: 'right' }}>
          <thead>
            <tr style={{ color: 'var(--text-muted)' }}>
              <th style={{ fontWeight: 400, padding: '0 0.6rem', textAlign: 'left' }}>constraint</th>
              <th style={{ fontWeight: 400, padding: '0 0.6rem' }}>slack</th>
              <th style={{ fontWeight: 400, padding: '0 0.6rem' }}>dual estimate</th>
            </tr>
          </thead>
          <tbody>
            {NAMES.map((name, i) => (
              <tr key={i} style={{ background: active[i] ? 'rgba(232, 89, 12, 0.12)' : undefined, fontWeight: active[i] ? 700 : 400 }}>
                <td style={{ padding: '0 0.6rem', textAlign: 'left' }}>{name}</td>
                <td style={{ padding: '0 0.6rem' }}>{s[i].toFixed(3)}</td>
                <td style={{ padding: '0 0.6rem' }}>{dual[i].toFixed(3)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="polytope-viz-controls" style={{ justifyContent: 'center', display: 'flex', gap: 8, alignItems: 'center' }}>
          <button
            type="button"
            className="polytope-viz-reset"
            disabled={!vertex || crossed}
            onClick={() => setCrossed(true)}
          >
            Cross over
          </button>
          <button type="button" className="polytope-viz-reset" onClick={() => { setK(0); setCrossed(false); }}>Reset</button>
        </div>
        <div style={{ fontSize: '0.9rem', minHeight: '2.8em', color: 'var(--text-muted)' }}>
          {crossed && vertex
            ? <>Solved the {guess.length} shaded constraints with equality: the vertex {shown(vertex)}.</>
            : vertex
              ? 'Exactly three constraints look active, and they pin down a vertex.'
              : `${guess.length} constraints look active. Keep lowering μ.`}
        </div>
      </div>
    </div>
  );
}

// ─── The natural logarithm ─────────────────────────────────────────────────────

/** A plain plot of ln x, to show how it behaves near 0. */
export function LogPlot() {
  const unit = 60;
  const [xMin, xMax, yMin, yMax] = [-0.8, 6.5, -4, 2.5];
  const px = (x: number) => (x - xMin) * unit;
  const py = (y: number) => (yMax - y) * unit;
  const width = (xMax - xMin) * unit;
  const height = (yMax - yMin) * unit;
  // Sample densely near 0, where the curve plunges
  const xs = Array.from({ length: 400 }, (_, i) => Math.exp(Math.log(0.018) + (i / 399) * (Math.log(xMax) - Math.log(0.018))));
  const points = xs.map(x => `${px(x)},${py(Math.log(x))}`).join(' ');

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={svgStyle}
      role="img"
      aria-label="The graph of the natural logarithm. It is negative for x below 1, zero at 1, and drops to minus infinity as x approaches 0 from the right."
    >
      <Arrow from={[px(xMin), py(0)]} to={[px(xMax), py(0)]} color="currentColor" width={1} />
      <Arrow from={[px(0), py(yMin)]} to={[px(0), py(yMax)]} color="currentColor" width={1} />
      {[1, 2, 3, 4, 5, 6].map(x => (
        <g key={x}>
          <line x1={px(x)} x2={px(x)} y1={py(0) - 4} y2={py(0) + 4} stroke="currentColor" />
          <text x={px(x)} y={py(0) + 22} textAnchor="middle" fill="currentColor">{x}</text>
        </g>
      ))}
      {[-3, -2, -1, 1, 2].map(y => (
        <g key={y}>
          <line x1={px(0) - 4} x2={px(0) + 4} y1={py(y)} y2={py(y)} stroke="currentColor" />
          <text x={px(0) - 9} y={py(y) + 5} textAnchor="end" fill="currentColor">{y}</text>
        </g>
      ))}
      <text x={px(xMax) - 4} y={py(0) - 8} textAnchor="end" fill="currentColor"><V name="x" /></text>
      <polyline points={points} fill="none" stroke={NORMAL} strokeWidth={3} />
      <text x={px(3.4)} y={py(Math.log(3.4)) - 10} fill={NORMAL}>ln <V name="x" /></text>
    </svg>
  );
}
