// What a reference popup contains. Pages carry only an empty popup shell; the
// contents of all of them are written once to ref-tooltips.json (see
// routes/ref-tooltips.json.ts) and filled in by BookLayout when first needed.
import registryJson from 'virtual:astro-math-book/registry';
import { renderInlineMath } from '../components/math/renderInlineMath';

const registry = registryJson;

export function refKind(entry: any) {
  // entry.kind is present in registries built after the kind field was added.
  // Fall back to type-name checks for older registry.json files.
  const isEquation = entry.kind === 'equation' || (entry.kind == null && entry.type === 'Equation');
  const isSection  = entry.kind === 'section'  || (entry.kind == null && entry.type === 'Section');
  const isChapter  = entry.kind === 'chapter';
  const isFloat    = entry.kind === 'float'    || (entry.kind == null && ['Figure', 'Table', 'Video'].includes(entry.type));
  const isAlgoLine = entry.kind === 'algoline';
  const isEnvStyled = !isEquation && !isSection && !isChapter && !isFloat && !isAlgoLine;
  return { isEquation, isSection, isChapter, isFloat, isAlgoLine, isEnvStyled };
}

/** Class and inline style of the popup shell. */
export function tooltipShell(entry: any): { className: string; style?: Record<string, string> } {
  if (refKind(entry).isEnvStyled) {
    const envType = entry.type.toLowerCase();
    return {
      className: 'ref-tooltip ref-tooltip--env',
      style: {
        borderLeftColor: `var(--env-${envType}-border)`,
        '--ref-tooltip-bg': `var(--env-${envType}-bg)`,
      },
    };
  }
  return {
    className: 'ref-tooltip',
    style: entry.type === 'Algorithm' ? { counterReset: 'algo-line' } : undefined,
  };
}

// Block elements are invalid inside the popup's <span>.
const inlineParagraphs = (html: string) => html
  .replace(/<p>/g, '<span style="display:block;margin:0.25em 0">')
  .replace(/<\/p>/g, '</span>');

// Index just past the </span> that closes the <span> opening at `start`.
function spanEnd(html: string, start: number): number {
  const tag = /<span\b|<\/span>/g;
  tag.lastIndex = start;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = tag.exec(html))) {
    depth += match[0] === '</span>' ? -1 : 1;
    if (depth === 0) return tag.lastIndex;
  }
  return html.length;
}

// The nth numbered line of an algorithm plus the indented block under it,
// or null if that line has no block.
export function algoLineWithChildren(html: string, targetLine: number): { html: string; lastLine: number } | null {
  const numberedLine = /<span class="algo-line(?! algo-comment)[ "]/g;
  const start = [...html.matchAll(numberedLine)][targetLine - 1]?.index;
  if (start == null) return null;
  const lineEnd = spanEnd(html, start);
  if (!html.startsWith('<span class="algo-block"', lineEnd)) return null;
  const subtree = html.slice(start, spanEnd(html, lineEnd));
  return { html: subtree, lastLine: targetLine + [...subtree.matchAll(numberedLine)].length - 1 };
}

/** An algorithm line's algorithm, and the line's block if it was asked for and has one. */
export function algoContext(entry: any, showChildren?: boolean) {
  const algoEntry: any = (registry as any)[entry.algoId];
  const algoBodyHTML = algoEntry ? inlineParagraphs(algoEntry.contentHTML) : '';
  const childrenView = showChildren && algoEntry ? algoLineWithChildren(algoBodyHTML, parseInt(entry.number, 10)) : null;
  const lineRange = childrenView ? `lines ${entry.number}–${childrenView.lastLine}` : `line ${entry.number}`;
  return { algoEntry, algoBodyHTML, childrenView, lineRange };
}

// "Chapter 2: Title › 2.1 Title", naming what encloses a section.
function hierarchyHTML(parents: any[] = []): string {
  if (!parents.length) return '';
  const crumbs = parents.map(({ type, number, title }) => {
    const name = title ? renderInlineMath(title) : '';
    if (type !== 'Chapter') return `${number} ${name}`;
    const prefix = typeof number === 'string' ? `Appendix ${number}` : `Chapter ${number}`;
    return name ? `${prefix}: ${name}` : prefix;
  });
  return `<span class="ref-hierarchy">${crumbs.join(' › ')}</span>`;
}

export function tooltipHTML(entry: any, showChildren?: boolean): string {
  const { isEquation, isSection, isChapter, isFloat, isAlgoLine } = refKind(entry);
  const bodyHTML = inlineParagraphs(entry.contentHTML);
  let tooltipHTML: string;

  if (isAlgoLine) {
    const { algoEntry, algoBodyHTML, childrenView, lineRange } = algoContext(entry, showChildren);
    const algoRef = (entry as any).algoLabel ?? `Algorithm ${(entry as any).algoNumber}`;
    let fullView = '';
    let toggleBtn = '';
    if (algoEntry) {
      const algoTitleHTML = algoEntry.title ? `. <em>${renderInlineMath(algoEntry.title)}</em>` : '';
      const algoHeaderHTML = `<span style="display:block;margin-bottom:0.4em"><strong>${algoEntry.type} ${algoEntry.number}</strong>${algoTitleHTML}</span>`;
      const targetLine = parseInt(entry.number, 10);
      let algoLineCount = 0;
      const highlightedAlgoBodyHTML = algoBodyHTML.replace(
        /<span class="(algo-line[^"]*)"/g,
        (_match, classes: string) => {
          if (classes.includes('algo-comment')) return `<span class="${classes}"`;
          algoLineCount++;
          if (algoLineCount === targetLine) return `<span class="${classes} algo-line--ref-highlight"`;
          return `<span class="${classes}"`;
        }
      );
      fullView = `<span class="ref-algo-view ref-algo-view--full" style="counter-reset:algo-line">${algoHeaderHTML}${highlightedAlgoBodyHTML}</span>`;
      toggleBtn = `<button class="ref-algo-toggle" onclick="var t=this.closest('.ref-algo-toggle-root');t.dataset.algoView=t.dataset.algoView==='full'?'':'full'"><span class="ref-algo-toggle__to-full">Full algorithm ↓</span><span class="ref-algo-toggle__to-line">Referenced ${childrenView ? 'lines' : 'line'} ↑</span></button>`;
    }
    // A block keeps its line numbers, so start the counter just before the first one.
    const lineBodyHTML = childrenView
      ? `<span style="display:block;counter-reset:algo-line ${parseInt(entry.number, 10) - 1}">${childrenView.html}</span>`
      : bodyHTML;
    const lineView = `<span class="ref-algo-view ref-algo-view--line"><span style="display:block;margin-bottom:0.3em"><strong>${algoRef}, ${lineRange}</strong></span>${lineBodyHTML}</span>`;
    tooltipHTML = `<span class="ref-algo-toggle-root">${lineView}${fullView}${toggleBtn}</span>`;
  } else if (isEquation) {
    tooltipHTML = bodyHTML;
  } else if (isSection) {
    const titleHTML = entry.title ? `: <em>${renderInlineMath(entry.title)}</em>` : '';
    tooltipHTML = `<strong>Section ${entry.number}</strong>${titleHTML}${hierarchyHTML(entry.parents)}`;
  } else if (isChapter) {
    const prefix = typeof entry.number === 'string' ? `Appendix ${entry.number}` : `Chapter ${entry.number}`;
    const titleHTML = entry.title ? `: <em>${renderInlineMath(entry.title)}</em>` : '';
    tooltipHTML = `<strong>${prefix}</strong>${titleHTML}`;
  } else {
    const isCaption = isFloat;
    const captionContent = entry.captionHTML ?? (entry.title ? renderInlineMath(entry.title) : '');
    const titleHTML = captionContent
      ? isCaption ? `. <em>${captionContent}</em>` : ` <em>(${captionContent})</em>`
      : '';
    const labelHTML = `<span style="display:block;margin-bottom:0.4em"><strong>${entry.type} ${entry.number}</strong>${titleHTML}</span>`;
    tooltipHTML = labelHTML + bodyHTML;
  }

  return tooltipHTML;
}
