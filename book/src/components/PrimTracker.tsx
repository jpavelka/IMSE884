import { type IterRecord, type UEdge, thStyle, tdBase } from './primAlgoUtils';

interface Props {
  U: Set<string>;
  history: IterRecord[];
  width: number;
}

const edgeLabel = (e: UEdge) => `(${[e.u, e.v].sort().join(', ')})`;
const rowHeadStyle = { ...thStyle, borderRight: '3px solid var(--text-muted)', whiteSpace: 'nowrap' as const };

/** The U and T sets plus the step-by-step table shown while running Prim's algorithm. */
export function PrimTracker({ U, history, width }: Props) {
  // From history rather than the T set, so edges are listed in the order added.
  const treeEdges = history.flatMap(rec => rec.addedEdge ? [edgeLabel(rec.addedEdge)] : []);

  return (
    <>
      <div style={{ fontSize: '0.82em', textAlign: 'center', maxWidth: `${width}px` }}>
        <div><em>U</em> = {U.size ? `{${[...U].sort().join(', ')}}` : '∅'}</div>
        <em>T</em> = {treeEdges.length ? `{${treeEdges.join(', ')}}` : '∅'}
      </div>

      <div style={{ overflowX: 'auto', maxWidth: `${width}px`, width: '100%' }}>
        <table style={{ borderCollapse: 'collapse', fontSize: '0.82em', margin: '0 auto' }}>
          <tbody>
            <tr>
              <th style={rowHeadStyle}>vertex added</th>
              {history.map((rec, i) => (
                <td key={i} style={tdBase}>
                  {rec.U.find(v => !history[i - 1]?.U.includes(v))}
                </td>
              ))}
            </tr>
            <tr>
              <th style={rowHeadStyle}>edge added</th>
              {history.map((rec, i) => (
                <td key={i} style={tdBase}>
                  {rec.addedEdge ? edgeLabel(rec.addedEdge) : '—'}
                </td>
              ))}
            </tr>
            <tr>
              <th style={rowHeadStyle}>weight added</th>
              {history.map((rec, i) => (
                <td key={i} style={tdBase}>{rec.addedEdge?.weight ?? '—'}</td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </>
  );
}
