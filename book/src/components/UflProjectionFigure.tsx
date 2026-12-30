/**
 * The two LP relaxations of uncapacitated facility location with two depots and four
 * clients, projected onto (x_1, x_2, y_11). Drag to rotate (needs a client:* directive);
 * in print it shows the starting view.
 *
 *   P_A:  max(0, 1 - 4 x_2) <= y_11 <= min(1, 4 x_1)
 *   P_D:  1 - x_2 <= y_11 <= x_1
 *
 * both with 0 <= x_1, x_2 <= 1 and x_1 + x_2 >= 1.
 */

import { ACCENT, NORMAL, Arrow, Orbit, V, dot, type Vec3 } from './HalfspaceFigures';

/** The integer points, which are the vertices of P_D and also vertices of P_A */
const A: Vec3 = [1, 0, 1];
const B: Vec3 = [0, 1, 0];
const C: Vec3 = [1, 1, 0];
const D: Vec3 = [1, 1, 1];
const INTEGER_POINTS = [A, B, C, D];

/** The fractional vertices of P_A */
const E: Vec3 = [1 / 4, 3 / 4, 1];
const F: Vec3 = [1 / 4, 1, 1];
const G: Vec3 = [3 / 4, 1 / 4, 0];
const H: Vec3 = [1, 1 / 4, 0];
const FRACTIONAL_VERTICES = [E, F, G, H];

/** The optimal solution of the aggregated relaxation */
const OPTIMUM: Vec3 = [1 / 2, 1 / 2, 1];

/** A face's outward normal and its corners in order around it */
type Face = { normal: Vec3; corners: Vec3[] };

const AGGREGATED: Face[] = [
  { normal: [1, 0, 0], corners: [A, H, C, D] }, // x_1 = 1
  { normal: [0, 1, 0], corners: [B, F, D, C] }, // x_2 = 1
  { normal: [0, 0, 1], corners: [A, D, F, E] }, // y_11 = 1
  { normal: [0, 0, -1], corners: [B, C, H, G] }, // y_11 = 0
  { normal: [-1, -1, 0], corners: [B, G, A, E] }, // x_1 + x_2 = 1
  { normal: [-4, 0, 1], corners: [B, E, F] }, // y_11 = 4 x_1
  { normal: [0, -4, -1], corners: [A, H, G] }, // y_11 = 1 - 4 x_2
];

const DISAGGREGATED: Face[] = [
  { normal: [-1, 0, 1], corners: [B, A, D] }, // y_11 = x_1
  { normal: [0, -1, -1], corners: [B, C, A] }, // y_11 = 1 - x_2
  { normal: [1, 0, 0], corners: [A, C, D] }, // x_1 = 1
  { normal: [0, 1, 0], corners: [B, D, C] }, // x_2 = 1
];

const START = { azimuth: (282 * Math.PI) / 180, elevation: (18 * Math.PI) / 180 };

/** A colored swatch and its name, for the legend under the picture. */
function Key({ color, round = false, children }: { color: string; round?: boolean; children: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 12, height: 12, background: color, borderRadius: round ? '50%' : 2 }} />
      {children}
    </span>
  );
}

export function UflProjection() {
  return (
    <div>
      <Orbit
        centre={[0.5, 0.5, 0.55]}
        zoom={205}
        start={START}
        label="Two nested polytopes in the variables x1, x2 and y11. The tetrahedron of the disaggregated relaxation, whose corners are the integer points, sits strictly inside the larger polytope of the aggregated relaxation. The optimal solution of the aggregated relaxation, at (1/2, 1/2, 1), is outside the tetrahedron. Drag to rotate."
      >
        {({ toViewer, project }) => {
          const toPoints = (polygon: Vec3[]) => polygon.map(project).join(' ');
          const split = (faces: Face[]) =>
            [true, false].map(side => faces.filter(f => (dot(f.normal, toViewer) > 0) === side));
          const [aggFront, aggBack] = split(AGGREGATED);
          const [disFront, disBack] = split(DISAGGREGATED);
          const optimum = project(OPTIMUM);
          const proofPoint = project(E);

          return (
            <>
              {/* Axes */}
              {[0, 1, 2].map(i => {
                const at = (t: number) => project([0, 1, 2].map(j => (j === i ? t : 0)) as Vec3);
                // The x_2 axis points mostly away from the viewer, so it is drawn longer
                const length = i === 1 ? 1.75 : 1.28;
                const label = at(length + 0.1);
                return (
                  <g key={i}>
                    <Arrow from={at(0)} to={at(length)} color="currentColor" width={1} />
                    <text x={label[0]} y={label[1] + 5} textAnchor="middle" fill="currentColor">
                      {i < 2 ? <V name="x" sub={i + 1} /> : <V name="y" sub={11} />}
                    </text>
                  </g>
                );
              })}

              {/* Painted back to front: P_D lies inside P_A, so it goes between P_A's far and near faces */}
              {aggBack.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill="none" stroke={ACCENT} strokeOpacity={0.7} strokeDasharray="4 4" />
              ))}
              {disBack.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill="none" stroke={NORMAL} strokeDasharray="4 4" />
              ))}
              {disFront.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill={NORMAL} fillOpacity={0.35} stroke={NORMAL} strokeWidth={2} strokeLinejoin="round" />
              ))}
              {aggFront.map((f, i) => (
                <polygon key={i} points={toPoints(f.corners)} fill={ACCENT} fillOpacity={0.14} stroke={ACCENT} strokeWidth={2} strokeLinejoin="round" />
              ))}

              {FRACTIONAL_VERTICES.map((v, i) => {
                const [cx, cy] = project(v);
                return <circle key={i} cx={cx} cy={cy} r={4} fill={ACCENT} />;
              })}
              {INTEGER_POINTS.map((v, i) => {
                const [cx, cy] = project(v);
                return <circle key={i} cx={cx} cy={cy} r={5} fill="currentColor" />;
              })}
              <circle cx={optimum[0]} cy={optimum[1]} r={6} fill="#dc2626" stroke="var(--bg)" strokeWidth={1.5} />
              <text x={optimum[0] + 4} y={optimum[1] + 24} textAnchor="middle" fill="#dc2626">(½, ½, 1)</text>
              <text x={proofPoint[0] + 10} y={proofPoint[1] + 5} textAnchor="start" fill={ACCENT}>(¼, ¾, 1)</text>
            </>
          );
        }}
      </Orbit>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '4px 20px', fontSize: '0.85em' }}>
        <Key color={ACCENT}>Aggregated</Key>
        <Key color={NORMAL}>Disaggregated</Key>
        <Key color="var(--text)" round>Integer points</Key>
        <Key color="#dc2626" round>Cost-10 solution</Key>
      </div>
    </div>
  );
}
