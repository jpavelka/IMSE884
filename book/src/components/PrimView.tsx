// The interactive Prim's algorithm step, shared by PrimAlgo and TSP2Approx.
import { useMemo, type ReactNode } from 'react';
import { computeEdgeGeom, toSvg, edgeKey } from './primAlgoUtils';
import type { usePrimPhase } from './usePrimPhase';
import { PrimPhaseCanvas } from './PrimPhaseCanvas';
import { PrimTracker } from './PrimTracker';

interface SizeProps {
  width: number;
  height: number;
  nodeRadius: number;
  labelFontSize: number;
  edgeWeightFontSize: number;
}

export function usePrimGeometry(
  { nodes, edges }: ReturnType<typeof usePrimPhase>['graph'],
  { width, height, nodeRadius, edgeWeightFontSize }: SizeProps,
) {
  const pad = nodeRadius + 6;
  const posMap = useMemo(
    () => new Map(nodes.map(n => [n.id, toSvg(n.x, n.y, width, height, pad)])),
    [nodes, width, height, pad],
  );
  const edgeGeom = useMemo(
    () => computeEdgeGeom(edges, posMap, nodeRadius, edgeWeightFontSize),
    [edges, posMap, nodeRadius, edgeWeightFontSize],
  );
  return { posMap, edgeGeom };
}

interface NavProps {
  onPrev: () => void;
  onNext: () => void;
  onReset: () => void;
  prevDisabled: boolean;
  nextDisabled: boolean;
  showReset: boolean;
}

export function NavButtons({ onPrev, onNext, onReset, prevDisabled, nextDisabled, showReset }: NavProps) {
  return (
    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
      <button onClick={onPrev} disabled={prevDisabled}>← Prev</button>
      <button onClick={onReset} style={{ visibility: showReset ? 'visible' : 'hidden' }}>Reset</button>
      <button onClick={onNext} disabled={nextDisabled}>Next →</button>
    </div>
  );
}

interface Props extends SizeProps {
  prim: ReturnType<typeof usePrimPhase>;
  geometry: ReturnType<typeof usePrimGeometry>;
  /** Buttons shown between the graph and the status line. */
  controls: ReactNode;
  /** Appended to the status line once the MST is complete. */
  doneHint?: string;
}

export function PrimView({ prim, geometry, controls, doneHint, ...size }: Props) {
  const { graph, snap, handleNodeClick, handleEdgeClick, toast, wrongEdge } = prim;
  const { phase, U, T, history } = snap;

  const totalWeight = graph.edges.reduce(
    (sum, e) => sum + (T.has(edgeKey(e.u, e.v)) ? e.weight : 0), 0,
  );

  const statusMsg = phase === 'done'
    ? `MST complete! Total weight: ${totalWeight}${doneHint ? `. ${doneHint}` : ''}`
    : phase === 'select-root'
    ? 'Click any vertex to choose the starting vertex.'
    : 'Click the minimum-cost edge with one endpoint in the tree (blue) and one outside.';

  return (
    <>
      <PrimPhaseCanvas
        nodes={graph.nodes} {...geometry} {...size}
        U={U} T={T} phase={phase}
        wrongEdge={wrongEdge} toast={toast}
        onNodeClick={phase === 'select-root' ? handleNodeClick : undefined}
        onEdgeClick={handleEdgeClick}
      />

      {controls}

      <div style={{
        fontSize: '0.9em', textAlign: 'center', maxWidth: `${size.width}px`,
        color: phase === 'done' ? '#16a34a' : 'var(--text-muted)',
        fontWeight: phase === 'done' ? 600 : 400,
      }}>
        {statusMsg}
      </div>

      <PrimTracker U={U} history={history} width={size.width} />
    </>
  );
}
