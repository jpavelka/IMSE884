import React, { useId } from 'react';

type Node = {
  id: string; x: number; y: number;
  label?: string;                 // text inside the circle in place of `id`
  note?: string;                  // extra text outside the circle, e.g. a supply
  notePosition?: 'above' | 'below';  // default 'above'
};
type Edge = {
  from: string; to: string; weight?: number;
  label?: string;  // text shown on the edge in place of `weight`; a leading "x_e" is set as a subscripted variable
  curve?: number;  // px the edge midpoint bows sideways; positive = to the right when travelling from `from` to `to` on screen
};
type EdgeStyle = { stroke?: string; strokeWidth?: number };
type NodeStyle = { fill?: string; stroke?: string; strokeWidth?: number; strokeDasharray?: string };

type GraphProps = {
  width: number;
  height: number;
  nodes: Node[];
  edges: Edge[];
  directed?: boolean;
  nodeRadius?: number;
  labelFontSize?: number;
  edgeWeightFontSize?: number;
  edgeStyles?: Record<string, EdgeStyle>;
  nodeStyles?: Record<string, NodeStyle>;
  edgeWeightOnTop?: boolean;
  printScale?: number;  // fraction of content width in print, e.g. 0.6 → 60%
  onNodeClick?: (id: string) => void;
  onNodeHover?: (id: string | null) => void;  // also fires on keyboard focus and blur
  onEdgeClick?: (from: string, to: string) => void;
};

const CURVE_OFFSET = 25;

// Splits a label such as "x_e=0" into variable, subscript and the rest.
const SUBSCRIPTED = /^([A-Za-z])_([A-Za-z0-9])(.*)$/;

export function Graph({
  width,
  height,
  nodes,
  edges,
  directed = false,
  nodeRadius = 20,
  labelFontSize = 16,
  edgeWeightFontSize = 14,
  edgeStyles = {},
  nodeStyles = {},
  edgeWeightOnTop = false,
  printScale = 0.8,
  onNodeClick,
  onNodeHover,
  onEdgeClick,
}: GraphProps) {
  const uid = useId().replace(/:/g, '');
  const markerId = `graph-arrow-${uid}`;

  // If any coordinate exceeds 1, treat all as pixel values; otherwise treat as
  // fractions of the usable area with (0,0) = bottom-left, (1,1) = top-right.
  const pixelMode = nodes.some(n => n.x > 1 || n.y > 1);
  // Leave room around the drawing for node notes, if there are any.
  const noteSpace = nodes.some(n => n.note !== undefined) ? edgeWeightFontSize + 6 : 0;
  const pad = nodeRadius + 4 + noteSpace;

  const toSvg = (x: number, y: number) => {
    if (pixelMode) return { x, y };
    return {
      x: pad + x * (width - 2 * pad),
      y: (height - pad) - y * (height - 2 * pad),
    };
  };

  const pos = new Map(nodes.map(n => [n.id, toSvg(n.x, n.y)]));
  const edgeSet = new Set(edges.map(e => `${e.from}->${e.to}`));
  const edgeClickProps = (e: Edge) =>
    onEdgeClick ? { onClick: () => onEdgeClick(e.from, e.to), style: { cursor: 'pointer' } } : {};

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{
        display: 'block', maxWidth: '100%', height: 'auto', color: 'var(--text)',
        ...(printScale !== undefined ? { '--graph-print-scale': String(printScale) } : {}),
      } as React.CSSProperties}
    >
      {directed && (
        <defs>
          <marker
            id={markerId}
            markerWidth="8"
            markerHeight="6"
            refX="8"
            refY="3"
            orient="auto"
          >
            <polygon points="0 0, 8 3, 0 6" fill="currentColor" />
          </marker>
        </defs>
      )}

      {edges.map((edge, i) => {
        const s = pos.get(edge.from)!;
        const t = pos.get(edge.to)!;
        const style = edgeStyles[`${edge.from},${edge.to}`] ?? {};
        const stroke = style.stroke ?? 'currentColor';
        const strokeWidth = style.strokeWidth ?? 1.5;

        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / len, uy = dy / len;
        const px = -uy, py = ux;

        const bidirectional = directed && edgeSet.has(`${edge.to}->${edge.from}`);
        // Offset of the quadratic control point; the curve's midpoint moves half as far.
        const bend = edge.curve !== undefined ? 2 * edge.curve : bidirectional ? CURVE_OFFSET : 0;

        if (bend !== 0) {
          const cpx = (s.x + t.x) / 2 + px * bend;
          const cpy = (s.y + t.y) / 2 + py * bend;
          const trim = directed ? nodeRadius : 0;
          const x1 = s.x + ux * trim;
          const y1 = s.y + uy * trim;
          const x2 = t.x - ux * trim;
          const y2 = t.y - uy * trim;
          const d = `M ${x1} ${y1} Q ${cpx} ${cpy} ${x2} ${y2}`;
          return (
            <g key={i} {...edgeClickProps(edge)}>
              <path
                d={d}
                fill="none"
                stroke={stroke}
                strokeWidth={strokeWidth}
                markerEnd={`url(#${markerId})`}
              />
              {/* Wide transparent hit area for easier clicking */}
              {onEdgeClick && <path d={d} fill="none" stroke="transparent" strokeWidth={14} />}
            </g>
          );
        }

        const x1 = directed ? s.x + ux * nodeRadius : s.x;
        const y1 = directed ? s.y + uy * nodeRadius : s.y;
        const x2 = directed ? t.x - ux * nodeRadius : t.x;
        const y2 = directed ? t.y - uy * nodeRadius : t.y;

        return (
          <g key={i} {...edgeClickProps(edge)}>
            <line
              x1={x1} y1={y1} x2={x2} y2={y2}
              stroke={stroke}
              strokeWidth={strokeWidth}
              markerEnd={directed ? `url(#${markerId})` : undefined}
            />
            {onEdgeClick && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth={14} />}
          </g>
        );
      })}

      {edges.map((edge, i) => {
        const label = edge.label ?? edge.weight?.toString();
        if (label === undefined) return null;
        const s = pos.get(edge.from)!;
        const t = pos.get(edge.to)!;
        const style = edgeStyles[`${edge.from},${edge.to}`] ?? {};
        const stroke = style.stroke ?? 'currentColor';

        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const len = Math.sqrt(dx * dx + dy * dy) || 1;
        const ux = dx / len, uy = dy / len;
        const px = -uy, py = ux;

        const bidirectional = directed && edgeSet.has(`${edge.to}->${edge.from}`);
        // Offset of the quadratic control point; the curve's midpoint moves half as far.
        const bend = edge.curve !== undefined ? 2 * edge.curve : bidirectional ? CURVE_OFFSET : 0;

        let lx: number, ly: number;
        if (bend !== 0) {
          const cpx = (s.x + t.x) / 2 + px * bend;
          const cpy = (s.y + t.y) / 2 + py * bend;
          const trim = directed ? nodeRadius : 0;
          const x1 = s.x + ux * trim;
          const y1 = s.y + uy * trim;
          const x2 = t.x - ux * trim;
          const y2 = t.y - uy * trim;
          const perpOffset = edgeWeightOnTop ? 0 : 10;
          lx = 0.25 * x1 + 0.5 * cpx + 0.25 * x2 + px * perpOffset;
          ly = 0.25 * y1 + 0.5 * cpy + 0.25 * y2 + py * perpOffset;
        } else {
          const perpOffset = edgeWeightOnTop ? 0 : 12;
          lx = (s.x + t.x) / 2 + px * perpOffset;
          ly = (s.y + t.y) / 2 + py * perpOffset;
        }

        const bgPad = 3;
        const charWidth = edgeWeightFontSize * 0.6;
        const sub = label.match(SUBSCRIPTED);
        const bgW = (label.length - (sub ? 1 : 0)) * charWidth + bgPad * 2;
        const bgH = edgeWeightFontSize + bgPad * 2;

        return (
          <g key={i}>
            {edgeWeightOnTop && (
              <rect
                x={lx - bgW / 2} y={ly - bgH / 2}
                width={bgW} height={bgH}
                fill="var(--bg)"
              />
            )}
            <text
              x={lx} y={ly}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={edgeWeightFontSize} fill={stroke}
            >
              {sub ? (
                <>
                  <tspan fontFamily="KaTeX_Math, serif" fontStyle="italic">{sub[1]}</tspan>
                  <tspan fontFamily="KaTeX_Math, serif" fontStyle="italic" fontSize="70%" dy={3}>{sub[2]}</tspan>
                  <tspan dy={-3}>{sub[3]}</tspan>
                </>
              ) : label}
            </text>
          </g>
        );
      })}

      {nodes.map(node => {
        const p = pos.get(node.id)!;
        const ns = nodeStyles[node.id] ?? {};
        return (
          <g key={node.id}
            {...(onNodeClick ? { onClick: () => onNodeClick(node.id), style: { cursor: 'pointer', userSelect: 'none' } } : {})}
            {...(onNodeHover ? {
              tabIndex: 0,
              'aria-label': `Node ${node.id}`,
              onMouseEnter: () => onNodeHover(node.id), onMouseLeave: () => onNodeHover(null),
              onFocus: () => onNodeHover(node.id), onBlur: () => onNodeHover(null),
            } : {})}
          >
            <circle
              cx={p.x} cy={p.y} r={nodeRadius}
              fill={ns.fill ?? 'var(--bg)'}
              stroke={ns.stroke ?? 'currentColor'}
              strokeWidth={ns.strokeWidth ?? 1.5}
              strokeDasharray={ns.strokeDasharray}
            />
            <text
              x={p.x} y={p.y}
              textAnchor="middle" dominantBaseline="middle"
              fontSize={labelFontSize}
              fill="currentColor"
            >
              {node.label ?? node.id}
            </text>
            {node.note !== undefined && (
              <text
                x={p.x}
                y={p.y + (node.notePosition === 'below' ? 1 : -1) * (nodeRadius + edgeWeightFontSize * 0.75)}
                textAnchor="middle" dominantBaseline="middle"
                fontSize={edgeWeightFontSize}
                fill="currentColor"
              >
                {node.note}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
