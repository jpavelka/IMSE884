/**
 * Full control of a branch and bound search: the reader solves, branches,
 * prunes and declares optimality, and is told when a move is invalid. The
 * enumeration tree has a small drawing of the nodes' regions beside it.
 * YourTurnRegion draws the whole feasible region on its own.
 * BnBGame is the same game for any problem, with an optional picture.
 * The instance and the rules are in yourTurnRules.ts.
 */

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ACCENT, NORMAL, Arrow, Orbit, V, type Vec3 } from './HalfspaceFigures';
import { NODE_STYLES } from './graphStyles';
import {
  CONSTRAINTS, LOWER, UPPER,
  THREE_VARIABLES, dot, faces, decimal, point, variable, boundText, describe, isActive, isInteger,
  newGame, solve, prune, branch, declare, finish, globalBound, solvedCount,
  type Game, type Move, type Feedback, type Problem, type TreeNode,
} from './yourTurnRules';

// Blue for the best solution and a dashed outline for anything still to be done,
// so that no state depends on telling red from green.
const BEST = { ...NODE_STYLES.active, sw: 3 };
const DASH = '4 3';

// ─── The regions ──────────────────────────────────────────────────────────────

const ROOT_FACES = faces(LOWER, UPPER);

const INTEGER_POINTS: Vec3[] = [0, 1, 2, 3].flatMap(x =>
  [0, 1, 2, 3].flatMap(y => [0, 1, 2, 3, 4, 5].map((z): Vec3 => [x, y, z])),
).filter(p => CONSTRAINTS.every(c => dot(c.a, p) <= c.b));

const inBox = (p: Vec3, { lo, hi }: TreeNode) => p.every((v, i) => v >= lo[i] && v <= hi[i]);

const VIEW = {
  centre: [2, 2, 3.5] as Vec3,
  zoom: 50,
  start: { azimuth: 0.62, elevation: 0.42 },
};

function Axes({ project }: { project: (v: Vec3) => [number, number] }) {
  return [0, 1, 2].map(i => {
    const at = (t: number) => project([0, 1, 2].map(j => (j === i ? t : 0)) as Vec3);
    return (
      <g key={i}>
        <Arrow from={at(0)} to={at(UPPER[i] + 0.7)} color="currentColor" width={1} />
        <text x={at(UPPER[i] + 1.05)[0]} y={at(UPPER[i] + 1.05)[1] + 5} textAnchor="middle" fill="currentColor">
          <V name="x" sub={i + 1} />
        </text>
      </g>
    );
  });
}

/** The feasible region of the root's LP, with the integer solutions in it */
export function YourTurnRegion() {
  return (
    <Orbit {...VIEW} label="The feasible region of the LP relaxation, with the integer solutions as dots. Drag to rotate.">
      {({ project }) => (
        <>
          <Axes project={project} />
          {ROOT_FACES.map((f, i) => (
            <polygon key={i} points={f.map(project).join(' ')} fill={ACCENT} fillOpacity={0.12}
              stroke={ACCENT} strokeWidth={f.length === 2 ? 3 : 1.2} strokeLinejoin="round" />
          ))}
          {INTEGER_POINTS.map(p => {
            const [x, y] = project(p);
            return <circle key={p.join()} cx={x} cy={y} r={3} fill="currentColor" fillOpacity={0.85} />;
          })}
        </>
      )}
    </Orbit>
  );
}

function Regions({ game }: { game: Game }) {
  const { nodes, incumbent, selected } = game;
  const node = nodes[selected];
  // A branched node shows its two pieces, so the slab between them is visible
  const shown = node.children ? node.children.map(c => nodes[c]) : [node];
  const others = nodes.filter(n => isActive(n) && !shown.includes(n));
  const solution = node.lp?.x as Vec3 | undefined;
  const gone = !node.children && !isActive(node);

  return (
    <Orbit
      {...VIEW}
      // Lettering and marks are oversized because the picture is drawn small
      fontSize={36}
      small
      label={`The feasible region of the selected node (${describe(game.problem, node)}) inside the region of the root. Drag to rotate.`}
    >
      {({ project }) => {
        const points = (polygon: Vec3[]) => polygon.map(project).join(' ');
        return (
          <>
            <Axes project={project} />

            {/* The root's region, for reference */}
            {ROOT_FACES.map((f, i) => (
              <polygon key={i} points={points(f)} fill="none" stroke="currentColor" strokeOpacity={0.22} />
            ))}

            {/* Other nodes still waiting */}
            {others.map(n => faces(n.lo as Vec3, n.hi as Vec3).map((f, i) => (
              <polygon key={`${n.id}-${i}`} points={points(f)} fill="none" stroke={ACCENT} strokeOpacity={0.55} strokeDasharray={DASH} />
            )))}

            {INTEGER_POINTS.map(p => {
              const [x, y] = project(p);
              const inside = shown.some(n => inBox(p, n));
              return <circle key={p.join()} cx={x} cy={y} r={inside ? 4 : 2.4} fill="currentColor" fillOpacity={inside ? 0.85 : 0.25} />;
            })}

            {shown.map(n => {
              const boundary = faces(n.lo as Vec3, n.hi as Vec3);
              const color = gone ? 'currentColor' : ACCENT;
              return (
                <g key={n.id}>
                  {boundary.map((f, i) => (
                    <polygon key={i} points={points(f)} fill={color} fillOpacity={gone ? 0.08 : 0.16}
                      stroke={color} strokeWidth={f.length === 2 ? 4 : 2} strokeLinejoin="round" />
                  ))}
                </g>
              );
            })}

            {incumbent && (
              <circle cx={project(incumbent.x as Vec3)[0]} cy={project(incumbent.x as Vec3)[1]} r={11} fill="none" stroke={ACCENT} strokeWidth={4.5}>
                <title>Incumbent {point(incumbent.x)}</title>
              </circle>
            )}
            {solution && !node.children && (
              <circle cx={project(solution)[0]} cy={project(solution)[1]} r={8} fill={NORMAL}>
                <title>LP solution {point(solution)}</title>
              </circle>
            )}
          </>
        );
      }}
    </Orbit>
  );
}

// ─── The tree ─────────────────────────────────────────────────────────────────

const SLOT = 76;
const LEVEL = 92;
/** How far down its edge a branch label sits, clear of the parent's value */
const LABEL_AT = 0.6;
const TREE_R = 15;
/** Size of the drawing when the tree is shrunk to fit */
const FIT_WIDTH = 560;
const FIT_LEVEL = 34;

/** Whether nothing at or below a node is still waiting */
const finished = (nodes: TreeNode[], id: number): boolean =>
  !isActive(nodes[id]) && (nodes[id].children?.every(c => finished(nodes, c)) ?? true);

const contains = (nodes: TreeNode[], id: number, target: number): boolean =>
  id === target || (nodes[id].children?.some(c => contains(nodes, c, target)) ?? false);

/**
 * Leaves take consecutive slots and each parent sits midway between its
 * children. A collapsed subtree takes a single slot.
 */
function layout(nodes: TreeNode[], collapsed: (id: number) => boolean) {
  const at = new Map<number, { x: number; y: number }>();
  let leaves = 0;
  let depth = 0;
  function place(id: number, level: number): number {
    depth = Math.max(depth, level);
    const children = collapsed(id) ? undefined : nodes[id].children;
    const x = children
      ? (place(children[0], level + 1) + place(children[1], level + 1)) / 2
      : SLOT * (leaves++ + 0.5);
    at.set(id, { x, y: 24 + LEVEL * level });
    return x;
  }
  place(0, 0);
  const width = Math.max(SLOT * leaves, 4 * SLOT);
  const shift = (width - SLOT * leaves) / 2;
  for (const p of at.values()) p.x += shift;
  return { at, width, height: LEVEL * depth + 66 };
}

const STATUS_NAMES = {
  pending: 'not yet solved',
  solved: 'waiting for a decision',
  branched: 'branched',
  infeasible: 'pruned as infeasible',
  bound: 'pruned by bound',
  optimality: 'pruned by optimality',
};

const size = (nodes: TreeNode[], id: number): number =>
  1 + (nodes[id].children?.reduce((s, c) => s + size(nodes, c), 0) ?? 0);

/** The whole tree at once, as unlabelled dots */
function SmallTree({ game, onSelect }: { game: Game; onSelect: (id: number) => void }) {
  const { nodes, incumbent, selected } = game;
  const { at, width, height } = layout(nodes, () => false);
  const place = (id: number) => {
    const { x, y } = at.get(id)!;
    return { x: x * FIT_WIDTH / width, y: 10 + (y - 24) / LEVEL * FIT_LEVEL };
  };
  // Small enough that the leaves don't touch
  const r = Math.min(6, 0.4 * SLOT * FIT_WIDTH / width);
  const bottom = (height - 66) / LEVEL * FIT_LEVEL + 20;
  return (
    <svg width="100%" viewBox={`0 0 ${FIT_WIDTH} ${bottom}`} style={{ display: 'block', maxWidth: FIT_WIDTH, margin: '0 auto' }}
      role="group" aria-label={`The enumeration tree, ${nodes.length} nodes`}>
      {nodes.filter(n => n.parent !== null).map(n => {
        const from = place(n.parent!);
        const to = place(n.id);
        return <line key={n.id} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" strokeOpacity={0.5} strokeWidth={0.8} />;
      })}
      {nodes.map(n => {
        const p = place(n.id);
        const fill = incumbent?.node === n.id ? BEST.stroke
          : isActive(n) ? 'var(--bg)'
          : n.status === 'branched' ? 'currentColor'
          : NODE_STYLES.wrong.stroke;
        return (
          <g key={n.id} onClick={() => onSelect(n.id)} style={{ cursor: 'pointer' }}>
            {n.id === selected && <circle cx={p.x} cy={p.y} r={r + 3} fill="none" stroke="currentColor" />}
            <circle cx={p.x} cy={p.y} r={r} fill={fill} stroke={isActive(n) ? 'currentColor' : 'none'} />
          </g>
        );
      })}
    </svg>
  );
}

export function Tree({ game, collapse, onSelect }: {
  game: Game;
  collapse: boolean;
  /** Leave out for a tree whose nodes can't be picked */
  onSelect?: (id: number) => void;
}) {
  const { nodes, incumbent, selected } = game;
  // Finished subtrees fold up, unless they hold the selected node or the incumbent
  const collapsed = (id: number) =>
    collapse && id !== 0 && !!nodes[id].children && finished(nodes, id)
    && !(id !== selected && contains(nodes, id, selected))
    && !(incumbent && contains(nodes, id, incumbent.node));
  const { at, width, height } = layout(nodes, collapsed);
  const visible = nodes.filter(n => at.has(n.id));

  // Keep the selected node in view as the tree outgrows its box
  const scroller = useRef<HTMLDivElement>(null);
  const x = at.get(selected)?.x;
  useEffect(() => {
    const box = scroller.current;
    if (!box || x === undefined) return;
    if (x < box.scrollLeft + SLOT || x > box.scrollLeft + box.clientWidth - SLOT) {
      box.scrollLeft = x - box.clientWidth / 2;
    }
  }, [x]);

  return (
    <div ref={scroller} style={{ overflowX: 'auto', width: '100%' }}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}
        style={{ display: 'block', margin: '0 auto' }} role="group" aria-label="The enumeration tree">
        {visible.filter(n => n.parent !== null).map(n => {
          const from = at.get(n.parent!)!;
          const to = at.get(n.id)!;
          return (
            <g key={n.id}>
              <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="currentColor" strokeWidth={1.2} />
              <text x={from.x + LABEL_AT * (to.x - from.x)} y={from.y + LABEL_AT * (to.y - from.y)} textAnchor="middle" dominantBaseline="middle"
                fontSize={12} fill="currentColor" stroke="var(--bg)" strokeWidth={5} style={{ paintOrder: 'stroke' }}>
                {n.branch}
              </text>
            </g>
          );
        })}
        {visible.map(n => {
          const p = at.get(n.id)!;
          const folded = collapsed(n.id);
          const style = incumbent?.node === n.id ? BEST
            : isActive(n) ? { ...NODE_STYLES.plain, sw: 2 }
            : n.status === 'branched' ? NODE_STYLES.plain
            : NODE_STYLES.wrong;
          const under = folded ? `${size(nodes, n.id) - 1} hidden`
            : n.lp === null ? 'infeas.'
            : n.lp ? decimal(n.lp.value)
            : `≤ ${boundText(n.bound)}`;
          return (
            <g key={n.id} role={onSelect ? 'button' : 'img'} tabIndex={onSelect ? 0 : undefined}
              style={{ cursor: onSelect ? 'pointer' : undefined }}
              aria-label={`${n.branch || 'root'}, ${STATUS_NAMES[n.status]}, ${under}`}
              aria-pressed={onSelect ? n.id === selected : undefined}
              onClick={() => onSelect?.(n.id)}
              onKeyDown={e => {
                if (onSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelect(n.id);
                }
              }}>
              {n.id === selected && (
                <circle cx={p.x} cy={p.y} r={TREE_R + 4} fill="none" stroke="currentColor" strokeWidth={1.5} />
              )}
              <circle cx={p.x} cy={p.y} r={TREE_R} fill="var(--bg)" />
              <circle cx={p.x} cy={p.y} r={TREE_R} fill={style.fill} stroke={style.stroke} strokeWidth={style.sw}
                strokeDasharray={isActive(n) ? DASH : undefined} />
              <text x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize={13}
                fill={style.text} style={{ userSelect: 'none' }}>
                {folded ? '+' : n.order ?? (n.status === 'pending' ? '?' : '✕')}
              </text>
              <text x={p.x} y={p.y + TREE_R + 14} textAnchor="middle" fontSize={12} fill="currentColor">{under}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ─── The game ─────────────────────────────────────────────────────────────────

const row = { display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center' } as const;

const FEEDBACK_STYLES: Record<Feedback['kind'], { label: string; color: string }> = {
  info: { label: '', color: 'var(--text-muted)' },
  wrong: { label: 'Not quite. ', color: NODE_STYLES.wrong.stroke },
};

const OPENING: Feedback = { kind: 'info', text: 'The root is active. Solve its LP to get started.' };

/** What the panel says about the selected node */
function summary({ point }: Problem, node: TreeNode): string {
  if (node.status === 'pending') return `not solved yet, bound ${boundText(node.bound)}`;
  // A node can be pruned by bound without ever being solved
  if (node.lp === undefined) return `never solved, bound ${boundText(node.bound)}`;
  if (!node.lp) return 'the LP is infeasible';
  const { x, value } = node.lp;
  return `LP solution ${point(x)}${x.every(isInteger) ? ' (integer)' : ''}, value ${decimal(value)}`;
}

export function YourTurnBnB() {
  return <BnBGame problem={THREE_VARIABLES} picture={game => <Regions game={game} />} />;
}

export function BnBGame({ problem, picture, canFinish = false }: {
  problem: Problem;
  picture?: (game: Game) => ReactNode;
  /** Offer to carry out the rest of the search for the reader */
  canFinish?: boolean;
}) {
  // Every position so far, newest last, so that moves can be undone
  const [history, setHistory] = useState(() => [newGame(problem)]);
  const [feedback, setFeedback] = useState(OPENING);
  const [mistakes, setMistakes] = useState(0);
  const [collapse, setCollapse] = useState(true);
  const [shrink, setShrink] = useState(false);
  const game = history[history.length - 1];
  const node = game.nodes[game.selected];
  const waiting = game.nodes.filter(isActive).length;

  // Looking at another node isn't a move, so it replaces the latest position
  const select = (id: number) =>
    setHistory(h => [...h.slice(0, -1), { ...h[h.length - 1], selected: id }]);

  function act({ game: after, feedback: said }: Move) {
    setFeedback(said);
    if (said.kind === 'wrong') setMistakes(m => m + 1);
    else if (after !== game) setHistory(h => [...h, after]);
  }

  function finishTree() {
    act(finish(game));
    // Show the whole tree, since seeing its size is the point
    setCollapse(false);
    setShrink(true);
  }

  function undo() {
    // Taking back the button's work goes back to the full-size tree
    if (game.helped !== undefined) setShrink(false);
    setHistory(h => h.slice(0, -1));
    setFeedback({ kind: 'info', text: 'Took back one move.' });
  }

  function restart() {
    setShrink(false);
    setHistory([newGame(problem)]);
    setFeedback(OPENING);
    setMistakes(0);
  }

  const lps = solvedCount(game);
  // Shrinking is only offered once the full-size tree has outgrown the figure
  const canShrink = canFinish && layout(game.nodes, () => false).width > FIT_WIDTH;
  const small = canShrink && shrink;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
      <div style={{ ...row, fontSize: '0.875em', color: 'var(--text-muted)', columnGap: 18 }}>
        <span>Incumbent: {game.incumbent ? `${problem.point(game.incumbent.x)}, value ${game.incumbent.value}` : 'none'}</span>
        <span>Global dual bound: {boundText(globalBound(game))}</span>
        <span>LPs solved: {lps}</span>
        <span>Active nodes: {waiting}</span>
        <span>Mistakes: {mistakes}</span>
      </div>

      {/* The regions sit to the upper right of the tree. Where there's no room they
          wrap, and wrap-reverse puts them above it. */}
      <div style={{ display: 'flex', flexWrap: 'wrap-reverse', alignItems: 'flex-end', gap: 8, width: '100%' }}>
        <div style={{ flex: '1 1 320px', minWidth: 0 }}>
          {small
            ? <SmallTree game={game} onSelect={select} />
            : <Tree game={game} collapse={collapse} onSelect={select} />}
        </div>
        {picture && (
          <div style={{ flex: '0 0 172px', margin: '0 auto' }}>
            {picture(game)}
          </div>
        )}
      </div>

      <div style={{ ...row, fontSize: '0.875em' }}>
        {canShrink && (
          <label style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <input type="checkbox" checked={shrink} onChange={e => setShrink(e.target.checked)} />
            Shrink to fit
          </label>
        )}
        {/* The small tree always shows every node */}
        <label style={{ display: 'flex', gap: 4, alignItems: 'center', opacity: small ? 0.5 : 1 }}>
          <input type="checkbox" checked={collapse} disabled={small} onChange={e => setCollapse(e.target.checked)} />
          Fold finished subtrees
        </label>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 12, width: '100%', maxWidth: 560, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ textAlign: 'center', fontSize: '0.9em' }}>
          <strong>Selected node:</strong> {describe(problem, node)}<br />
          {summary(problem, node)}
          {node.status === 'pending' && (
            <button type="button" onClick={() => act(solve(game, game.selected))} disabled={game.done} style={{ marginLeft: 8 }}>Solve LP</button>
          )}
        </div>

        {/* Every move is always offered, so choosing the right one is up to the reader */}
        <div style={row}>
          <span style={{ fontSize: '0.9em' }}>Branch on:</span>
          {problem.lower.map((_, j) => (
            <button key={j} type="button" onClick={() => act(branch(game, game.selected, j))} disabled={!isActive(node) || game.done}>
              {variable(j)}
            </button>
          ))}
        </div>
        <div style={row}>
          <span style={{ fontSize: '0.9em' }}>Prune by:</span>
          {(['infeasible', 'bound', 'optimality'] as const).map(reason => (
            <button key={reason} type="button" onClick={() => act(prune(game, game.selected, reason))} disabled={!isActive(node) || game.done}>
              {reason === 'infeasible' ? 'infeasibility' : reason}
            </button>
          ))}
        </div>

        <div aria-live="polite" style={{ fontSize: '0.9em', textAlign: 'center', minHeight: '4.5em', color: FEEDBACK_STYLES[feedback.kind].color }}>
          <strong>{FEEDBACK_STYLES[feedback.kind].label}</strong>{feedback.text}
          {game.done && (
            <div style={{ fontWeight: 600, marginTop: 4 }}>
              {game.helped === undefined
                ? `You solved ${lps} LPs with ${mistakes} ${mistakes === 1 ? 'mistake' : 'mistakes'}.`
                : `The tree took ${lps} LPs: ${lps - game.helped} from you and ${game.helped} from the button.`}
            </div>
          )}
        </div>
      </div>

      <div style={row}>
        <button type="button" onClick={() => act(declare(game))} disabled={game.done}>Declare optimal</button>
        {canFinish && (
          <button type="button" onClick={finishTree} disabled={game.done}>Finish the tree for me</button>
        )}
        <button type="button" onClick={undo} disabled={history.length === 1}>Undo</button>
        <button type="button" onClick={restart}>Start over</button>
      </div>
    </div>
  );
}
