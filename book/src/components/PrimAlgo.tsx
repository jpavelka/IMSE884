import { usePrimPhase } from './usePrimPhase';
import { NavButtons, PrimView, usePrimGeometry } from './PrimView';

interface Props {
  width?: number;
  height?: number;
  nodeRadius?: number;
  labelFontSize?: number;
  edgeWeightFontSize?: number;
  /** 0–1 multiplier applied to all edge probabilities. 1 = current defaults, 0 = minimum connectivity only. */
  density?: number;
}

export function PrimAlgo({
  width = 520,
  height = 340,
  nodeRadius = 22,
  labelFontSize = 18,
  edgeWeightFontSize = 14,
  density = 1,
}: Props) {
  const size = { width, height, nodeRadius, labelFontSize, edgeWeightFontSize };
  const prim = usePrimPhase(density);
  const { graph, snap, stepIndex, goPrev, goNext, reset, newGraph } = prim;
  const geometry = usePrimGeometry(graph, size);
  const done = snap.phase === 'done';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
      <button onClick={newGraph}>New graph</button>

      <PrimView
        prim={prim} geometry={geometry} {...size}
        controls={
          <NavButtons
            onPrev={goPrev} onNext={goNext} onReset={reset}
            prevDisabled={stepIndex === 0} nextDisabled={done} showReset={done}
          />
        }
      />
    </div>
  );
}
