// Random instances, layout and edge geometry shared by the shortest path figures
// (DijkstraAlgo and ShortestPathProblem).

export type Node = { id: string; x: number; y: number };
export type Edge = { from: string; to: string; weight: number };

// ── Random graph ──────────────────────────────────────────────────────────────

const GROUPS = [['s'], ['a', 'b'], ['c', 'd'], ['e', 'f'], ['t']] as const;

export const RANDOM_POSITIONS: Record<string, { x: number; y: number }> = {
  s: { x: 0,    y: 0.5  },
  a: { x: 0.25, y: 0.92 },
  b: { x: 0.25, y: 0.08 },
  c: { x: 0.5,  y: 0.92 },
  d: { x: 0.5,  y: 0.08 },
  e: { x: 0.75, y: 0.92 },
  f: { x: 0.75, y: 0.08 },
  t: { x: 1,    y: 0.5  },
};

const EDGE_PARAMS: [number, [number, number]][] = [
  [0.85, [1,  5]],
  [0.45, [3,  9]],
  [0.18, [6, 13]],
  [0.07, [9, 16]],
];

function randInt(lo: number, hi: number) {
  return Math.floor(Math.random() * (hi - lo + 1)) + lo;
}

export function makeRandomGraph(
  minEdges?: number,
  maxEdges?: number,
): { nodes: Node[]; edges: Edge[]; source: string; target: string } {
  const nodes: Node[] = GROUPS.flat().map(id => ({ id, ...RANDOM_POSITIONS[id] }));
  const mandatory: Edge[] = [];
  const optional: Edge[] = [];

  for (let i = 0; i < GROUPS.length; i++) {
    for (let j = i + 1; j < GROUPS.length; j++) {
      const dist = j - i;
      const [prob, [lo, hi]] = EDGE_PARAMS[Math.min(dist - 1, 3)];
      let added = false;
      for (const u of GROUPS[i]) {
        for (const v of GROUPS[j]) {
          // s always has an edge to both a and b.
          const required = u === 's' && dist === 1;
          if (required || Math.random() < prob) {
            (required ? mandatory : optional).push({ from: u, to: v, weight: randInt(lo, hi) });
            added = true;
          }
        }
      }
      if (dist === 1 && !added) {
        const u = GROUPS[i][randInt(0, GROUPS[i].length - 1)];
        const v = GROUPS[j][randInt(0, GROUPS[j].length - 1)];
        mandatory.push({ from: u, to: v, weight: randInt(lo, hi) });
      }
    }
  }

  if (maxEdges !== undefined) {
    const maxOptional = Math.max(0, maxEdges - mandatory.length);
    while (optional.length > maxOptional) optional.splice(randInt(0, optional.length - 1), 1);
  }

  const edges = [...mandatory, ...optional];

  const intoT = new Set(edges.filter(e => e.to === 't').map(e => e.from));
  if (intoT.size < 2) {
    const [lo, hi] = EDGE_PARAMS[0][1];
    const candidates = ['e', 'f', 'c', 'd', 'a', 'b'].filter(id => !intoT.has(id));
    edges.push({ from: candidates[randInt(0, candidates.length - 1)], to: 't', weight: randInt(lo, hi) });
  }

  if (minEdges !== undefined && edges.length < minEdges) {
    const existingKeys = new Set(edges.map(e => `${e.from},${e.to}`));
    const eligible: Array<{ from: string; to: string; lo: number; hi: number }> = [];
    for (let i = 0; i < GROUPS.length; i++) {
      for (let j = i + 1; j < GROUPS.length; j++) {
        const dist = j - i;
        const [, [lo, hi]] = EDGE_PARAMS[Math.min(dist - 1, 3)];
        for (const u of GROUPS[i])
          for (const v of GROUPS[j])
            if (!existingKeys.has(`${u},${v}`))
              eligible.push({ from: u, to: v, lo, hi });
      }
    }
    for (let k = eligible.length - 1; k > 0; k--) {
      const r = randInt(0, k);
      [eligible[k], eligible[r]] = [eligible[r], eligible[k]];
    }
    for (const e of eligible) {
      if (edges.length >= minEdges) break;
      edges.push({ from: e.from, to: e.to, weight: randInt(e.lo, e.hi) });
    }
  }

  return { nodes, edges, source: 's', target: 't' };
}

// ── Coordinate mapping ────────────────────────────────────────────────────────

export function toSvg(
  x: number, y: number,
  width: number, height: number,
  pad: number,
): { x: number; y: number } {
  if (x > 1 || y > 1) return { x, y };
  return {
    x: pad + x * (width - 2 * pad),
    y: (height - pad) - y * (height - 2 * pad),
  };
}

// ── Edge geometry & conflict resolution ──────────────────────────────────────

export const CURVE = 65;
const CHAR_W = 0.62;
const LABEL_PAD_X = 5;
const LABEL_PAD_Y = 3;

export type EdgeGeom = {
  edge: Edge;
  x1: number; y1: number; x2: number; y2: number;
  ux: number; uy: number;
  px: number; py: number;
  mx: number; my: number;
  curveOffset: number;
};

export function labelPos(g: EdgeGeom) {
  return {
    lx: g.mx + g.px * g.curveOffset * 0.5,
    ly: g.my + g.py * g.curveOffset * 0.5,
  };
}

export function labelSize(weight: number, fontSize: number) {
  const w = String(weight).length * fontSize * CHAR_W + LABEL_PAD_X * 2;
  const h = fontSize + LABEL_PAD_Y * 2;
  return { w, h };
}

function conflicts(a: EdgeGeom, b: EdgeGeom, fontSize: number) {
  const la = labelPos(a), lb = labelPos(b);
  const sa = labelSize(a.edge.weight, fontSize), sb = labelSize(b.edge.weight, fontSize);
  return Math.abs(la.lx - lb.lx) < (sa.w + sb.w) / 2
      && Math.abs(la.ly - lb.ly) < (sa.h + sb.h) / 2;
}

export function computeEdgeGeom(
  edges: Edge[],
  posMap: Map<string, { x: number; y: number }>,
  nodeRadius: number,
  fontSize: number,
  forcedCurves: Record<string, number> = {},
): EdgeGeom[] {
  const geom: EdgeGeom[] = edges.map(edge => {
    const s = posMap.get(edge.from)!;
    const t = posMap.get(edge.to)!;
    const dx = t.x - s.x, dy = t.y - s.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const ux = dx / len, uy = dy / len;
    const px = -uy, py = ux;
    const key = `${edge.from},${edge.to}`;
    return {
      edge,
      x1: s.x + ux * nodeRadius, y1: s.y + uy * nodeRadius,
      x2: t.x - ux * nodeRadius, y2: t.y - uy * nodeRadius,
      ux, uy, px, py,
      mx: (s.x + t.x) / 2, my: (s.y + t.y) / 2,
      curveOffset: forcedCurves[key] ?? 0,
    };
  });

  const forcedKeys = new Set(Object.keys(forcedCurves));

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < geom.length; i++) {
      for (let j = i + 1; j < geom.length; j++) {
        if (!conflicts(geom[i], geom[j], fontSize)) continue;
        const a = geom[i], b = geom[j];
        const aForced = forcedKeys.has(`${a.edge.from},${a.edge.to}`);
        const bForced = forcedKeys.has(`${b.edge.from},${b.edge.to}`);
        if (aForced && bForced) continue;
        const dot = (b.mx - a.mx) * a.px + (b.my - a.my) * a.py;
        const sign = dot <= 0 ? 1 : -1;
        if (!aForced) a.curveOffset += sign * CURVE;
        if (!bForced) b.curveOffset -= sign * CURVE;
      }
    }
  }

  return geom;
}

// Bends the two long edges of the random layout around the vertices between them.
export const RANDOM_CURVES: Record<string, number> = { 'a,e': -CURVE * 1.25, 'b,f': CURVE * 1.25 };
