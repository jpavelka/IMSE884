/**
 * SVG Venn diagram of "if A then B": the region A inside the region B. Drawn in
 * the style of HalfspaceFigures.
 */

import { ACCENT, NORMAL, V, svgStyle } from './HalfspaceFigures';

export function ImplicationVenn() {
  return (
    <svg
      width={300}
      height={240}
      viewBox="0 0 300 240"
      style={{ ...svgStyle, fontSize: 24 }}
      role="img"
      aria-label="A circle labeled A lying entirely inside a larger circle labeled B."
    >
      <circle cx={150} cy={120} r={112} fill={ACCENT} fillOpacity={0.22} stroke={ACCENT} strokeWidth={2.5} />
      <circle cx={115} cy={135} r={58} fill={NORMAL} fillOpacity={0.22} stroke={NORMAL} strokeWidth={2.5} />
      <text x={115} y={143} textAnchor="middle" fill={NORMAL}><V name="A" /></text>
      <text x={200} y={85} textAnchor="middle" fill={ACCENT}><V name="B" /></text>
    </svg>
  );
}
