/**
 * The two LP relaxations for independent sets in a triangle: one inequality per
 * edge, or the single clique inequality. Drag to rotate (needs a client:*
 * directive); in print it shows the starting view.
 */

import { ACCENT, NORMAL, Arrow, Orbit, V, dot, type Vec3 } from './HalfspaceFigures';

const O: Vec3 = [0, 0, 0];
const UNITS: Vec3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** The fractional vertex of the edge formulation */
const HALF: Vec3 = [0.5, 0.5, 0.5];

/** Faces of the edge formulation, each with its outward normal. Face i of each list is opposite e_i. */
const AXIS_FACES = [0, 1, 2].map(i => ({
  normal: UNITS[i].map(t => -t) as Vec3,
  corners: [O, UNITS[(i + 1) % 3], UNITS[(i + 2) % 3]],
}));
const EDGE_FACES = [0, 1, 2].map(i => ({
  normal: UNITS[i].map(t => 1 - t) as Vec3,
  corners: [UNITS[(i + 1) % 3], HALF, UNITS[(i + 2) % 3]],
}));

/** Each edge of the edge formulation's polytope, with the two faces that meet there */
const EDGES = [0, 1, 2].flatMap(i => {
  const [j, k] = [(i + 1) % 3, (i + 2) % 3];
  return [
    { ends: [O, UNITS[i]], faces: [AXIS_FACES[j], AXIS_FACES[k]], color: ACCENT },
    { ends: [UNITS[j], UNITS[k]], faces: [AXIS_FACES[i], EDGE_FACES[i]], color: ACCENT },
    { ends: [UNITS[i], HALF], faces: [EDGE_FACES[j], EDGE_FACES[k]], color: NORMAL },
  ];
});

/** Turned so that the cap is seen nearly from the side */
const START = { azimuth: (118 * Math.PI) / 180, elevation: (14 * Math.PI) / 180 };

export function CliqueFormulationFigure() {
  return (
    <Orbit
      centre={[0.45, 0.45, 0.6]}
      zoom={185}
      start={START}
      label="Two nested solids in the unit cube. The clique formulation is the tetrahedron with corners at the origin and the three unit points. The edge formulation contains it, adding a cap that reaches the point (1/2, 1/2, 1/2). Drag to rotate."
    >
      {({ toViewer, project }) => {
        const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
        const front = (face: { normal: Vec3 }) => dot(face.normal, toViewer) > 0;
        const edge = ({ ends, color }: (typeof EDGES)[number], i: number, hidden: boolean) => {
          const [from, to] = ends.map(project);
          return (
            <line
              key={i}
              x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]}
              stroke={color}
              strokeWidth={hidden ? 1.2 : 2}
              strokeDasharray={hidden ? '5 4' : undefined}
              strokeLinecap="round"
            />
          );
        };
        const visible = EDGES.map(e => e.faces.some(front));
        const half = project(HALF);

        return (
          <>
            {UNITS.map((u, i) => {
              const at = (t: number) => project(u.map(x => t * x) as Vec3);
              const [x, y] = at(1.55);
              return (
                <g key={i}>
                  <Arrow from={at(1)} to={at(1.4)} color="currentColor" width={1} />
                  <text x={x} y={y + 5} textAnchor="middle" fill="currentColor"><V name="x" sub={i + 1} /></text>
                </g>
              );
            })}

            {EDGES.map((e, i) => !visible[i] && edge(e, i, true))}

            {/* The clique inequality's face, x1 + x2 + x3 = 1, inside the larger solid */}
            <polygon points={toPoints(UNITS)} fill={ACCENT} fillOpacity={0.45} stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />

            {AXIS_FACES.map((f, i) => front(f) && (
              <polygon key={i} points={toPoints(f.corners)} fill={ACCENT} fillOpacity={0.15} />
            ))}
            {/* The cap that only the edge formulation has */}
            {EDGE_FACES.map((f, i) => front(f) && (
              <polygon key={i} points={toPoints(f.corners)} fill={NORMAL} fillOpacity={0.35} />
            ))}

            {EDGES.map((e, i) => visible[i] && edge(e, i, false))}

            {/* The integer points, shared by both */}
            {[O, ...UNITS].map((v, i) => {
              const [x, y] = project(v);
              return <circle key={i} cx={x} cy={y} r={4.5} fill="currentColor" />;
            })}
            <circle cx={half[0]} cy={half[1]} r={5} fill={NORMAL} />
            <text x={half[0] - 10} y={half[1] - 8} textAnchor="end" fill={NORMAL}>(½, ½, ½)</text>
          </>
        );
      }}
    </Orbit>
  );
}
