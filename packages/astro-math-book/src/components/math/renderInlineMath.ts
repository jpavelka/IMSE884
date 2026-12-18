import katex from 'katex';
import { katexMacros } from 'virtual:astro-math-book/katex-macros';
import registry from 'virtual:astro-math-book/registry';
import { refKind, tooltipShell } from '../../lib/refTooltip';

/** Renders a string that may contain $...$ inline math via KaTeX. */
export function renderInlineMath(text: string): string {
  return text.replace(/\$([^$]+)\$/g, (_, math) =>
    katex.renderToString(math, { throwOnError: false, output: 'html', macros: katexMacros })
  );
}

/**
 * Like renderInlineMath, but also expands [ref:id] tokens into a full
 * .ref/.ref-tooltip structure identical to what <Ref> renders, so hover
 * tooltips work automatically via the existing CSS.
 *
 * Syntax supported inside annotation strings:
 *
 *   [ref:some:id]          — link with auto-generated label (same as <Ref id="some:id"/>)
 *   [ref:some:id|alt text] — link with a custom label     (same as <Ref id="some:id" altLabel="alt text"/>)
 *   $...$                  — inline KaTeX math
 *
 * Use this wherever JSX components cannot be embedded in a string,
 * e.g. AnnotatedAlign annotation strings (MDX files cannot pass JSX as
 * annotation values because Astro's JSX runtime is incompatible with React
 * children).
 */
export function renderAnnotationText(text: string): string {
  return text
    .replace(/\$([^$]+)\$/g, (_, math) =>
      katex.renderToString(math, { throwOnError: false, output: 'html', macros: katexMacros })
    )
    .replace(/\[ref:([\w:.-]+)(?:\|([^\]]*))?\]/g, (_, id, altLabel?: string) => {
      const entry = registry[id];
      if (!entry) return `<span class="ref--unknown">[?:${id}]</span>`;

      const { isEquation, isSection, isChapter, isAlgoLine } = refKind(entry);

      let linkLabel: string;
      if (isEquation) {
        linkLabel = `(${entry.label ?? entry.number})`;
      } else if (isSection) {
        linkLabel = `§${entry.number}`;
      } else if (isChapter) {
        linkLabel = entry.label ?? (typeof entry.number === 'string' ? `Appendix ${entry.number}` : `Chapter ${entry.number}`);
      } else if (isAlgoLine) {
        const algoRef = (entry as any).algoLabel ?? `Algorithm ${(entry as any).algoNumber}`;
        linkLabel = entry.label ?? `${algoRef}, line ${entry.number}`;
      } else {
        linkLabel = entry.label ?? ((entry.type === 'Definition' || (entry as any).refByTitle) && entry.title
          ? entry.title
          : `${entry.type} ${entry.number}`);
      }

      if ((entry as any).draft) return `<span class="ref ref--draft">${altLabel ?? linkLabel}</span>`;

      const shell = tooltipShell(entry);
      const styleAttr = shell.style
        ? ` style="${Object.entries(shell.style)
            .map(([k, v]) => `${k.startsWith('--') ? k : k.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}:${v}`)
            .join(';')}"`
        : '';
      const displayLabel = altLabel?.trim() || linkLabel;
      return (
        `<span class="ref">` +
        `<a href="${entry.href}" class="ref-link">${displayLabel}</a>` +
        `<span class="${shell.className}"${styleAttr} data-ref-tooltip="${id}"></span>` +
        `</span>`
      );
    });
}
