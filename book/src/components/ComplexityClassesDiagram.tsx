import React, { useRef, useState } from 'react';

// Euler/Venn-style picture of the complexity classes. The checkboxes choose
// which of P = NP, NP = coNP and P = NP ∩ coNP to assume (unchecked means
// "assume ≠"; the last is only a free choice when the first two are off), and
// the diagram redraws accordingly. Solid regions are non-empty under the
// chosen assumptions; hatched regions might still be empty (open questions).

const W = 690, H = 335;

const NP = { cx: 320, cy: 170, rx: 150, ry: 110 };
const CONP = { cx: 460, cy: 170, rx: 150, ry: 110 };
const HARD = { cx: 130, cy: 170, rx: 150, ry: 115 };
const P = { cx: 390, cy: 170, rx: 55, ry: 50 };

const C = {
  np: '#3b82f6',
  conp: '#22c55e',
  both: '#14b8a6',
  npc: '#a855f7',
  hard: '#ef4444',
  p: '#f59e0b',
};

const mix = (c: string, pct: number) => `color-mix(in srgb, ${c} ${pct}%, var(--bg))`;
const solid = (c: string): React.CSSProperties => ({ fill: mix(c, 32) });
const E = (e: typeof NP) => ({ cx: e.cx, cy: e.cy, rx: e.rx, ry: e.ry });

function Hatch({ id, color }: { id: string; color: string }) {
  return (
    <pattern id={id} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="8" height="8" style={{ fill: mix(color, 14) }} />
      <line x1="0" y1="0" x2="0" y2="8" style={{ stroke: mix(color, 60) }} strokeWidth="2" />
    </pattern>
  );
}

type Info = { title: string; text: string };

const INFO = {
  p: { title: 'P', text: 'Shortest Path, MST, Assignment, Min-Cost Flow, LP' },
  npc: { title: 'NP-complete', text: 'Knapsack, MaxWtIndSet, Set Cover, TSP, IP, SAT, 3-SAT, Clique' },
  npcAll: { title: 'NP-complete', text: 'Everything in P (Shortest Path, MST, …) plus Knapsack, TSP, SAT, …' },
  hardOnly: { title: 'NP-hard, not in NP', text: 'Optimization versions (e.g. find the best TSP tour), halting problem' },
  pLens: { title: 'P = NP ∩ coNP', text: 'Shortest Path, MST, Assignment, Min-Cost Flow, LP. Integer factoring would be here too' },
  npConp: { title: 'NP ∩ coNP beyond P', text: 'None of ours. Candidate: integer factoring' },
  npOnly: { title: 'NP-intermediate', text: 'None of ours. Candidate: graph isomorphism' },
  npOnlyEq: { title: 'NP-intermediate', text: 'None of ours. Candidates: graph isomorphism, factoring' },
  conpOnly: { title: 'coNP only', text: 'Complements of NP-complete problems, e.g. “is this formula unsatisfiable?”' },
  trivial: { title: 'Outside NP-hard', text: 'Only the trivial always-YES and always-NO problems' },
} satisfies Record<string, Info>;

type RegionId = keyof typeof INFO;

const label: React.CSSProperties = { fill: 'var(--text)', textAnchor: 'middle', fontSize: 14 };
const title: React.CSSProperties = { ...label, fontSize: 19, fontWeight: 700 };

export function ComplexityClassesDiagram() {
  const [pEqNP, setPEqNP] = useState(false);
  const [npEqCoNP, setNpEqCoNP] = useState(false);
  const [lensEqP, setLensEqP] = useState(false);
  const coEq = pEqNP || npEqCoNP; // P = NP forces NP = coNP
  // P = NP forces P = NP ∩ coNP; NP = coNP (with P ≠ NP) rules it out.
  const lens = pEqNP || (!coEq && lensEqP);
  const [active, setActive] = useState<RegionId | null>(null);
  const [pos, setPos] = useState({ x: 0, y: 0, flip: false });
  const wrapRef = useRef<HTMLDivElement>(null);

  const track = (id: RegionId, e: React.MouseEvent) => {
    const r = wrapRef.current!.getBoundingClientRect();
    const x = e.clientX - r.left;
    setPos({ x, y: e.clientY - r.top, flip: x > r.width - 280 });
    setActive(id);
  };

  // Hover (or tap) a region to see examples; the last region touched stays selected.
  const reg = (id: RegionId) => ({
    onMouseEnter: (e: React.MouseEvent) => track(id, e),
    onMouseMove: (e: React.MouseEvent) => track(id, e),
    onMouseLeave: () => setActive(null),
    onClick: (e: React.MouseEvent) => track(id, e),
    style: { cursor: 'pointer', filter: active === id ? 'brightness(1.25) saturate(1.3)' : undefined } as React.CSSProperties,
  });
  const hit = (id: RegionId, base: React.CSSProperties = {}) => {
    const r = reg(id);
    return { ...r, style: { ...base, ...r.style } };
  };
  const info = active ? INFO[active] : null;

  const status = pEqNP
    ? 'P = NP = coNP'
    : coEq ? 'P ≠ NP, NP = coNP'
    : lens ? 'P ≠ NP, NP ≠ coNP, P = NP ∩ coNP' : 'P ≠ NP, NP ≠ coNP, P ≠ NP ∩ coNP';

  return (
    // 130% of the column width, centered, so it spills evenly into both margins (capped at the viewport).
    <div ref={wrapRef} style={{ width: 'min(130%, 96vw)', position: 'relative', left: '50%', transform: 'translateX(-50%)' }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', display: 'block', margin: '0 auto' }}
        role="img" aria-label={`Venn-style diagram of P, NP, coNP and NP-hard, assuming ${status}`}>
        <defs>
          <Hatch id="cc-both" color={C.both} />
          <clipPath id="cc-clip-np"><ellipse {...E(NP)} /></clipPath>
          <clipPath id="cc-clip-conp"><ellipse {...E(CONP)} /></clipPath>
        </defs>

        <g transform="translate(40 0)">
          {/* NP-hard (non-empty outside NP, e.g. the halting problem) */}
          <ellipse {...E(HARD)} {...hit('hardOnly', solid(C.hard))} />

          {/* NP (= coNP, and = P, when assumed) */}
          <ellipse {...E(NP)} {...hit(pEqNP ? 'trivial' : coEq ? 'npOnlyEq' : 'npOnly', solid(pEqNP ? C.p : C.np))} />
          {!coEq && <ellipse {...E(CONP)} {...hit('conpOnly', solid(C.conp))} />}
          {!coEq && (
            <g clipPath="url(#cc-clip-np)">
              {lens
                ? <ellipse {...E(CONP)} {...hit('pLens', solid(C.p))} />
                : <ellipse {...E(CONP)} fill="url(#cc-both)" {...hit('npConp')} />}
            </g>
          )}
          {/* NP-complete = NP ∩ NP-hard */}
          <g clipPath="url(#cc-clip-np)">
            <ellipse {...E(HARD)} {...hit(pEqNP ? 'npcAll' : 'npc', solid(C.npc))} />
          </g>
          {!lens && <ellipse {...E(P)} {...hit('p', solid(C.p))} />}

          {/* outlines and labels sit on top but let the pointer through */}
          <g pointerEvents="none">
          <ellipse {...E(HARD)} fill="none" stroke={C.hard} strokeWidth="2" />
          <ellipse {...E(NP)} fill="none" stroke={pEqNP ? C.p : C.np} strokeWidth="2" />
          {!coEq && <ellipse {...E(CONP)} fill="none" stroke={C.conp} strokeWidth="2" />}
          {!pEqNP && !lens && <ellipse {...E(P)} fill="none" stroke={C.p} strokeWidth="2" />}
          {!coEq && lens && (
            <>
              <g clipPath="url(#cc-clip-np)"><ellipse {...E(CONP)} fill="none" stroke={C.p} strokeWidth="2" /></g>
              <g clipPath="url(#cc-clip-conp)"><ellipse {...E(NP)} fill="none" stroke={C.p} strokeWidth="2" /></g>
            </>
          )}

          {/* class names */}
          <text x={130} y={40} style={{ ...title, fill: C.hard }}>NP-hard</text>
          {pEqNP ? (
            <text x={320} y={40} style={{ ...title, fill: C.p }}>P = NP = coNP</text>
          ) : coEq ? (
            <text x={320} y={40} style={{ ...title, fill: C.np }}>NP = coNP</text>
          ) : (
            <>
              <text x={320} y={40} style={{ ...title, fill: C.np }}>NP</text>
              <text x={460} y={40} style={{ ...title, fill: C.conp }}>coNP</text>
            </>
          )}

          {/* region labels */}
          <text x={225} y={175} style={label}>NP-complete</text>
          {!pEqNP && <text x={390} y={177} style={{ ...title, fontSize: 22 }}>P</text>}
          </g>
        </g>

        {/* legend */}
        <g transform="translate(60 308)">
          <rect width="22" height="16" rx="2" style={{ fill: mix('#888', 40), stroke: '#888' }} />
          <text x={30} y={13} style={{ ...label, textAnchor: 'start' }}>non-empty under these assumptions</text>
          {!coEq && !lens && (
            <g transform="translate(300 0)">
              <rect width="22" height="16" rx="2" fill="url(#cc-both)" stroke="#888" />
              <text x={30} y={13} style={{ ...label, textAnchor: 'start' }}>possibly empty (open question)</text>
            </g>
          )}
        </g>
      </svg>

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem 1.5rem', justifyContent: 'center', marginTop: '0.5rem', marginBottom: '0.25rem', fontSize: '1rem' }}>
        <label style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={pEqNP} onChange={e => { setPEqNP(e.target.checked); setActive(null); }} /> Assume P = NP
        </label>
        <label style={{ cursor: pEqNP ? 'not-allowed' : 'pointer', opacity: pEqNP ? 0.7 : 1 }}
          title={pEqNP ? 'Follows from P = NP' : undefined}>
          <input type="checkbox" checked={coEq} disabled={pEqNP} onChange={e => { setNpEqCoNP(e.target.checked); setActive(null); }} /> Assume NP = coNP
        </label>
        <label style={{ cursor: coEq ? 'not-allowed' : 'pointer', opacity: coEq ? 0.7 : 1 }}
          title={pEqNP ? 'Follows from P = NP' : coEq ? 'Impossible if P ≠ NP and NP = coNP' : undefined}>
          <input type="checkbox" checked={lens} disabled={coEq} onChange={e => { setLensEqP(e.target.checked); setActive(null); }} /> Assume P = NP ∩ coNP
        </label>
      </div>
      <div style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-muted)', marginBottom: 0 }}>
        Showing: {status}
      </div>

      {info && (
        <div style={{
          position: 'absolute', left: pos.x + (pos.flip ? -14 : 14), top: pos.y + 14, pointerEvents: 'none',
          transform: pos.flip ? 'translateX(-100%)' : undefined, zIndex: 10, maxWidth: 260,
          padding: '0.4rem 0.65rem', background: 'var(--bg)', border: '1px solid var(--border)',
          borderRadius: 6, boxShadow: '0 2px 8px rgba(0,0,0,0.2)', fontSize: '0.85rem', lineHeight: 1.35,
        }}>
          <strong>{info.title}</strong><br />{info.text}
        </div>
      )}
    </div>
  );
}
