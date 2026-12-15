/**
 * The numerics behind the interior-point figure: the log-barrier central path of
 * the 3D running example (maximize 2x_1 + x_2 + 3x_3 over the seven constraints
 * a_i . x <= b_i). No React in here.
 */

import { CONSTRAINTS } from './PolytopeFigures';

export type Vec3 = [number, number, number];

export const OBJECTIVE: Vec3 = [2, 1, 3];
export const OPTIMUM: Vec3 = [3, 3 / 2, 2];

const dot = (u: Vec3, v: Vec3) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
export const value = (x: Vec3) => dot(OBJECTIVE, x);

/** The slack b_i - a_i . x of every constraint */
export const slacks = (x: Vec3) => CONSTRAINTS.map(([a, b]) => b - dot(a, x));

type Matrix = [Vec3, Vec3, Vec3];

/** Solves M z = r by Cramer's rule */
export function solve3(M: Matrix, r: Vec3): Vec3 {
  const det = ([a, b, c]: Matrix) => a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  const d = det(M);
  return [0, 1, 2].map(j => det(M.map((row, i) => row.map((v, k) => (k === j ? r[i] : v))) as Matrix) / d) as Vec3;
}

/** The Newton step and decrement for phi(x) = -c.x / mu - sum_i log(b_i - a_i . x) */
function newton(x: Vec3, mu: number) {
  const s = slacks(x);
  const g: Vec3 = OBJECTIVE.map(c => -c / mu) as Vec3;
  const H: Matrix = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  CONSTRAINTS.forEach(([a], i) => {
    for (let j = 0; j < 3; j++) {
      g[j] += a[j] / s[i];
      for (let k = 0; k < 3; k++) H[j][k] += (a[j] * a[k]) / s[i] ** 2;
    }
  });
  const step = solve3(H, g.map(v => -v) as Vec3);
  return { step, decrement: Math.sqrt(-dot(g, step)) };
}

/** The point x(mu) of the central path, by damped Newton from `from` */
function centralPoint(mu: number, from: Vec3): Vec3 {
  let x = from;
  for (let iter = 0; iter < 100; iter++) {
    const { step, decrement } = newton(x, mu);
    if (decrement < 1e-12) break;
    let t = decrement > 1 ? 1 / (1 + decrement) : 1;
    const move = (t: number) => x.map((v, i) => v + t * step[i]) as Vec3;
    while (Math.min(...slacks(move(t))) <= 0) t /= 2;
    x = move(t);
  }
  return x;
}

export interface PathPoint {
  mu: number;
  x: Vec3;
}

/** The central path at `count` values of mu, from `high` down to `low` on a log scale */
export function centralPath(high: number, low: number, count: number): PathPoint[] {
  let x: Vec3 = [1, 1, 1];
  return Array.from({ length: count }, (_, i) => {
    const mu = high * (low / high) ** (i / (count - 1));
    x = centralPoint(mu, x);
    return { mu, x };
  });
}

/** The vertex where the constraints with these indices are all tight, if they pin one down */
export function vertexOf(rows: number[]): Vec3 | null {
  if (rows.length !== 3) return null;
  const M = rows.map(i => CONSTRAINTS[i][0]) as Matrix;
  const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
  if (Math.abs(det) < 1e-9) return null;
  return solve3(M, rows.map(i => CONSTRAINTS[i][1]) as Vec3);
}
