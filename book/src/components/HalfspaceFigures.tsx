/**
 * SVG pictures of a halfspace in R^2 and R^3. The 2D one is static. The 3D one
 * can be dragged to rotate it (needs a client:* directive); in print it shows the
 * starting view.
 */

import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { useTouchActivation } from './useTouchActivation';

export type Vec2 = [number, number];
export type Vec3 = [number, number, number];

export const ACCENT = '#3b82f6';
export const NORMAL = '#e8590c';

export const svgStyle = {
  display: 'block',
  margin: '0 auto',
  maxWidth: '100%',
  height: 'auto',
  color: 'var(--text)',
  fontFamily: 'KaTeX_Main, serif',
  fontSize: 17,
} as const;

/** A math variable with an optional subscript, for use inside <text>. */
export function V({ name, sub }: { name: string; sub?: number }) {
  return (
    <>
      <tspan fontFamily="KaTeX_Math, serif" fontStyle="italic">{name}</tspan>
      {sub !== undefined && (
        <>
          <tspan fontSize="70%" dy="4">{sub}</tspan>
          {/* zero-width space: returns the baseline for what follows */}
          <tspan dy="-4">&#8203;</tspan>
        </>
      )}
    </>
  );
}

export function Arrow({ from, to, color, width = 1.5 }: { from: Vec2; to: Vec2; color: string; width?: number }) {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const head = (side: number): Vec2 => [
    to[0] - 9 * Math.cos(angle + side * 0.4),
    to[1] - 9 * Math.sin(angle + side * 0.4),
  ];
  return (
    <g>
      <line x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={color} strokeWidth={width} />
      <polygon points={[to, head(1), head(-1)].join(' ')} fill={color} />
    </g>
  );
}

// ─── 2D: x_1 + 2x_2 <= 4 ──────────────────────────────────────────────────────

export function Halfspace2d() {
  const unit = 60;
  const [xMin, xMax, yMin, yMax] = [-1.5, 6, -2, 4];
  const p = (x: number, y: number): Vec2 => [(x - xMin) * unit, (yMax - y) * unit];
  const onLine = (x: number): Vec2 => p(x, (4 - x) / 2);
  const text = (x: number, y: number) => ({ x: p(x, y)[0], y: p(x, y)[1], fill: 'currentColor' });
  const width = (xMax - xMin) * unit;
  const height = (yMax - yMin) * unit;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={svgStyle}
      role="img"
      aria-label="The halfplane on and below the line x1 + 2 x2 = 4, with normal vector a pointing away from it."
    >
      <polygon points={[onLine(xMin), onLine(xMax), p(xMax, yMin), p(xMin, yMin)].join(' ')} fill={ACCENT} fillOpacity={0.22} />

      <Arrow from={p(xMin, 0)} to={p(xMax, 0)} color="currentColor" width={1} />
      <Arrow from={p(0, yMin)} to={p(0, yMax)} color="currentColor" width={1} />
      {/* Ticks at each integer */}
      {[-1, 1, 2, 3, 4, 5].map(x => (
        <line key={x} x1={p(x, 0)[0]} x2={p(x, 0)[0]} y1={p(x, 0)[1] - 4} y2={p(x, 0)[1] + 4} stroke="currentColor" />
      ))}
      {[-1, 1, 2, 3].map(y => (
        <line key={y} y1={p(0, y)[1]} y2={p(0, y)[1]} x1={p(0, y)[0] - 4} x2={p(0, y)[0] + 4} stroke="currentColor" />
      ))}
      <text {...text(5.7, 0.15)}><V name="x" sub={1} /></text>
      <text {...text(0.15, 3.75)}><V name="x" sub={2} /></text>
      <text {...text(4, -0.38)} textAnchor="middle">4</text>
      <text {...text(-0.15, 1.7)} textAnchor="end">2</text>

      <line x1={onLine(xMin)[0]} y1={onLine(xMin)[1]} x2={onLine(xMax)[0]} y2={onLine(xMax)[1]} stroke={ACCENT} strokeWidth={2.5} />

      <Arrow from={p(2, 1)} to={p(2.6, 2.2)} color={NORMAL} width={2} />
      <text {...text(2.7, 2.25)} fill={NORMAL}><V name="a" /></text>
    </svg>
  );
}

// ─── 3D: x_1 + 2x_2 + 2x_3 <= 10, drawn inside the cube [0,4]^3 ───────────────

const A: Vec3 = [1, 2, 2];
const BETA = 10;
const SIDE = 4;

export const dot = (u: Vec3, v: Vec3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
interface View {
  azimuth: number;
  elevation: number;
}

const START: View = { azimuth: (25 * Math.PI) / 180, elevation: (22 * Math.PI) / 180 };
const MAX_ELEVATION = (85 * Math.PI) / 180;

/** Orthographic camera orbiting `centre`. */
function camera({ azimuth: az, elevation: el }: View, centre: Vec3, zoom: number) {
  const toViewer: Vec3 = [Math.cos(el) * Math.cos(az), Math.cos(el) * Math.sin(az), Math.sin(el)];
  const right: Vec3 = [-Math.sin(az), Math.cos(az), 0];
  const up: Vec3 = [-Math.sin(el) * Math.cos(az), -Math.sin(el) * Math.sin(az), Math.cos(el)];
  const project = (v: Vec3): Vec2 => {
    const c = v.map((x, i) => x - centre[i]) as Vec3;
    return [220 + zoom * dot(c, right), 200 - zoom * dot(c, up)];
  };
  return { toViewer, project };
}

/** The six faces of the cube, each with its outward normal and corners in order. */
const CUBE_FACES = [0, 1, 2].flatMap(axis =>
  [0, SIDE].map(value => {
    const corners = [[0, 0], [SIDE, 0], [SIDE, SIDE], [0, SIDE]].map(([s, t]) => {
      const v: Vec3 = [0, 0, 0];
      v[axis] = value;
      v[(axis + 1) % 3] = s;
      v[(axis + 2) % 3] = t;
      return v;
    });
    const normal: Vec3 = [0, 0, 0];
    normal[axis] = value === 0 ? -1 : 1;
    return { normal, corners };
  }),
);

/** Where segment pq crosses the plane a·x = beta, if it does. */
function crossing(p: Vec3, q: Vec3): Vec3 | null {
  const dp = dot(A, p) - BETA;
  const dq = dot(A, q) - BETA;
  if (dp * dq >= 0) return null;
  const t = dp / (dp - dq);
  return [0, 1, 2].map(i => p[i] + t * (q[i] - p[i])) as Vec3;
}

/** The part of a polygon satisfying a·x <= beta. */
function clip(polygon: Vec3[]): Vec3[] {
  return polygon.flatMap((p, i) => {
    const cross = crossing(p, polygon[(i + 1) % polygon.length]);
    const kept = dot(A, p) <= BETA ? [p] : [];
    return cross ? [...kept, cross] : kept;
  });
}

/** The cross-section of the cube by the plane, with corners in order around it. */
const SECTION: Vec3[] = (() => {
  const points = CUBE_FACES.flatMap(({ corners }) =>
    corners.map((p, i) => crossing(p, corners[(i + 1) % 4])).filter((v): v is Vec3 => v !== null),
  );
  const centre = [0, 1, 2].map(i => points.reduce((s, p) => s + p[i], 0) / points.length) as Vec3;
  // Angle about the centre, measured in a basis of the plane
  const e1: Vec3 = [2, -1, 0];
  const e2: Vec3 = [2, 4, -5]; // A × e1
  const angle = (p: Vec3) => {
    const d = p.map((x, i) => x - centre[i]) as Vec3;
    return Math.atan2(dot(d, e2) / Math.hypot(...e2), dot(d, e1) / Math.hypot(...e1));
  };
  return points.sort((p, q) => angle(p) - angle(q));
})();

/**
 * A drawing with the "tap to interact" overlay of useTouchActivation on top. Only the
 * drawing goes inside, so that the controls below it work without activating it first.
 */
export function Gated({ blocked, activate, children }: { blocked: boolean; activate: () => void; children: ReactNode }) {
  return (
    <div style={{ position: 'relative' }}>
      {children}
      {blocked && (
        <button type="button" className="polytope-viz-touch-overlay" onClick={activate} aria-label="Activate figure interaction">
          <span>Tap to interact</span>
        </button>
      )}
    </div>
  );
}

interface OrbitProps {
  /** The point in the middle of the picture, which the view rotates about */
  centre: Vec3;
  /** Pixels per unit */
  zoom: number;
  label: string;
  /** The view shown at first and after a reset, in radians */
  start?: View;
  /** Size of the lettering in drawing units. Raise it if the picture is shown small. */
  fontSize?: number;
  /** For a picture too narrow for the drag hint: leaves only a reset button */
  small?: boolean;
  children: (view: ReturnType<typeof camera>) => ReactNode;
}

/** An SVG whose 3D contents can be dragged to rotate them. */
export function Orbit({ centre, zoom, label, start = START, fontSize = svgStyle.fontSize, small = false, children }: OrbitProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastPointer = useRef<Vec2 | null>(null);
  const [view, setView] = useState(start);
  const { gestureBlocked, activate } = useTouchActivation(containerRef);

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (gestureBlocked) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    lastPointer.current = [e.clientX, e.clientY];
  };
  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    if (!lastPointer.current) return;
    const dx = e.clientX - lastPointer.current[0];
    const dy = e.clientY - lastPointer.current[1];
    lastPointer.current = [e.clientX, e.clientY];
    setView(v => ({
      azimuth: v.azimuth - 0.008 * dx,
      elevation: Math.max(-MAX_ELEVATION, Math.min(MAX_ELEVATION, v.elevation + 0.008 * dy)),
    }));
  };
  const stopDrag = () => { lastPointer.current = null; };

  return (
    <div ref={containerRef} style={{ position: 'relative' }}>
      <Gated blocked={gestureBlocked} activate={activate}>
      <svg
        width={440}
        height={400}
        viewBox="0 0 440 400"
        style={{ ...svgStyle, fontSize, cursor: 'grab', userSelect: 'none', touchAction: gestureBlocked ? 'auto' : 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stopDrag}
        onPointerCancel={stopDrag}
        role="img"
        aria-label={label}
      >
        {children(camera(view, centre, zoom))}
      </svg>
      </Gated>
      <div className="polytope-viz-controls" style={{ justifyContent: 'center' }}>
        {!small && <span>Drag to rotate</span>}
        <button type="button" className="polytope-viz-reset" onClick={() => setView(start)}>{small ? 'Reset' : 'Reset view'}</button>
      </div>
    </div>
  );
}

export function Halfspace3d() {
  return (
    <Orbit
      centre={[SIDE / 2, SIDE / 2, SIDE / 2]}
      zoom={42}
      label="The part of a cube lying on one side of the plane x1 + 2 x2 + 2 x3 = 10, with normal vector a pointing away from it. Drag to rotate."
    >
      {({ toViewer, project }) => {
        const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
        const faces = CUBE_FACES.map(f => ({ ...f, front: dot(f.normal, toViewer) > 0, kept: clip(f.corners) }));
        const axes = [0, 1, 2].map(i => {
          const at = (t: number) => {
            const v: Vec3 = [0, 0, 0];
            v[i] = t;
            return project(v);
          };
          return { origin: at(0), corner: at(SIDE), tip: at(SIDE + 1.3), label: at(SIDE + 1.7) };
        });
        const base: Vec3 = [2, 2, 2]; // lies on the plane
        const tip = base.map((x, i) => x + 0.8 * A[i]) as Vec3;
        const aLabel = base.map((x, i) => x + 0.95 * A[i]) as Vec3;

        // The slice and its normal face the viewer, or sit behind the rest of the solid
        const fromFront = dot(A, toViewer) > 0;
        const slice = (
          <>
            <polygon points={toPoints(SECTION)} fill={ACCENT} fillOpacity={0.45} stroke={ACCENT} strokeWidth={2.5} strokeLinejoin="round" />
            <Arrow from={project(base)} to={project(tip)} color={NORMAL} width={2} />
            <text x={project(aLabel)[0]} y={project(aLabel)[1]} textAnchor="middle" fill={NORMAL}><V name="a" /></text>
          </>
        );

        return (
          <>
            {/* Axes: dashed inside the cube */}
            {axes.map(({ origin, corner, tip: end, label }, i) => (
              <g key={i}>
                <line x1={origin[0]} y1={origin[1]} x2={corner[0]} y2={corner[1]} stroke="currentColor" strokeOpacity={0.45} strokeDasharray="4 4" />
                <Arrow from={corner} to={end} color="currentColor" width={1} />
                <text x={label[0]} y={label[1] + 5} textAnchor="middle" fill="currentColor"><V name="x" sub={i + 1} /></text>
              </g>
            ))}

            {!fromFront && slice}

            {/* Outline of the whole cube, to show what was cut away */}
            {faces.map((f, i) => f.front && (
              <polygon key={i} points={toPoints(f.corners)} fill="none" stroke="currentColor" strokeOpacity={0.25} />
            ))}

            {/* The kept part of the cube */}
            {faces.map((f, i) => f.front && f.kept.length > 2 && (
              <polygon key={i} points={toPoints(f.kept)} fill={ACCENT} fillOpacity={0.18} stroke={ACCENT} strokeWidth={1.2} strokeLinejoin="round" />
            ))}

            {fromFront && slice}
          </>
        );
      }}
    </Orbit>
  );
}
