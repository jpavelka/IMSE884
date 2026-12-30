// Vertex and edge styles for the interactive graph figures, following the
// chapter 2 algorithm figures: blue is work in progress, green is the optimal
// answer, red is a mistake (or, in branch and bound trees, a pruned node).

export const NODE_STYLES = {
  plain:   { fill: 'var(--bg)', stroke: 'currentColor', text: 'currentColor', sw: 1.5 },
  active:  { fill: '#dbeafe',   stroke: '#2563eb',      text: '#1e3a8a',      sw: 2 },
  optimal: { fill: '#bbf7d0',   stroke: '#16a34a',      text: '#16a34a',      sw: 2.5 },
  wrong:   { fill: '#fee2e2',   stroke: '#dc2626',      text: '#dc2626',      sw: 2 },
};

export const EDGE_STYLES = {
  plain:   { stroke: 'currentColor', sw: 1.5 },
  active:  { stroke: '#2563eb',      sw: 3 },
  optimal: { stroke: '#16a34a',      sw: 3 },
  wrong:   { stroke: '#dc2626',      sw: 3.5 },
};

/** Opacity of vertices outside the answer once it is shown. */
export const DIMMED_OPACITY = 0.35;
