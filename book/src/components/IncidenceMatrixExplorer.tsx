/**
 * An editable digraph shown beside its directed incidence matrix. The starting
 * graph is server-rendered, so it is what print and the PDF show.
 */

import { useState } from 'react';
import katex from 'katex';
import { Graph } from './Graph';

const NODES = [
  { id: 'a', x: 0, y: 0.5 },
  { id: 'b', x: 0.4, y: 1 },
  { id: 'c', x: 0.4, y: 0 },
  { id: 'd', x: 1, y: 0.85 },
  { id: 'e', x: 1, y: 0.15 },
];

type Arc = { from: string; to: string };

const INITIAL_ARCS: Arc[] = [
  { from: 'a', to: 'b' },
  { from: 'a', to: 'c' },
  { from: 'b', to: 'c' },
  { from: 'b', to: 'd' },
  { from: 'c', to: 'e' },
  { from: 'd', to: 'e' },
];

/** The matrix as LaTeX, with columns in alphabetical order of arc. */
function matrixLatex(arcs: Arc[]) {
  const columns = [...arcs].sort((p, q) => (p.from + p.to).localeCompare(q.from + q.to));
  const header = columns.map(({ from, to }) => ` & (${from},${to})`).join('');
  const rows = NODES.map(({ id }) =>
    id + columns.map(({ from, to }) => ` & ${from === id ? 1 : to === id ? -1 : 0}`).join(''),
  );
  return `A = \\begin{array}{c|${'c'.repeat(columns.length)}} ${header} \\\\ \\hline ${rows.join(' \\\\ ')} \\end{array}`;
}

export function IncidenceMatrixExplorer() {
  const [arcs, setArcs] = useState(INITIAL_ARCS);
  /** The first vertex clicked for a new arc. */
  const [tail, setTail] = useState<string | null>(null);

  function clickVertex(id: string) {
    if (tail === null) {
      setTail(id);
      return;
    }
    if (tail !== id && !arcs.some(a => a.from === tail && a.to === id)) {
      setArcs([...arcs, { from: tail, to: id }]);
    }
    setTail(null);
  }

  function removeArc(from: string, to: string) {
    setArcs(arcs.filter(a => a.from !== from || a.to !== to));
    setTail(null);
  }

  function reset() {
    setArcs(INITIAL_ARCS);
    setTail(null);
  }

  return (
    // A fixed width keeps the graph from moving as the matrix gains or loses columns.
    <div style={{ width: 640, maxWidth: '100%' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: '1em 1.5em' }}>
        <Graph
          width={220} height={200}
          printScale={1}
          directed
          nodes={NODES}
          edges={arcs}
          nodeStyles={tail ? { [tail]: { stroke: 'var(--link)', strokeWidth: 3.5 } } : {}}
          onNodeClick={clickVertex}
          onEdgeClick={removeArc}
        />
        <div style={{ flex: '1 1 340px', minWidth: 0, overflowX: 'auto', fontSize: '0.85em' }}>
          <div
            style={{ width: 'max-content', margin: '0 auto' }}
            dangerouslySetInnerHTML={{ __html: katex.renderToString(matrixLatex(arcs)) }}
          />
        </div>
      </div>
      <div className="no-print" style={{ marginTop: 8, textAlign: 'center', fontSize: '0.875em', color: 'var(--text-muted)' }}>
        <div>
          {tail === null
            ? 'Click an arc to remove it. Click one vertex and then another to add an arc between them.'
            : `Click the vertex where the new arc should end, or ${tail} again to cancel.`}
        </div>
        <button onClick={reset} style={{ marginTop: 6 }}>Reset graph</button>
      </div>
    </div>
  );
}
