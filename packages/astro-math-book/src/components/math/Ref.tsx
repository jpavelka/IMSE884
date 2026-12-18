
import registryJson from 'virtual:astro-math-book/registry';
import { renderInlineMath } from './renderInlineMath';
import { algoContext, refKind, tooltipShell } from '../../lib/refTooltip';

const registry = registryJson;

interface Props {
  id: string;
  altLabel?: string;
  useTitle?: boolean;
  useEnvNum?: boolean;
  short?: boolean;
  showChildren?: boolean;
  textTransform?: 'lowercase' | 'uppercase' | 'capitalize';
}

function applyTextTransform(str: string, transform: 'lowercase' | 'uppercase' | 'capitalize'): string {
  const fn =
    transform === 'lowercase' ? (s: string) => s.toLowerCase() :
    transform === 'uppercase' ? (s: string) => s.toUpperCase() :
    (s: string) => s.replace(/\b\w/g, c => c.toUpperCase());
  return str.split(/(\$[^$]+\$)/).map((part, i) => i % 2 === 0 ? fn(part) : part).join('');
}

export function Ref({ id, altLabel, useTitle, useEnvNum, short, showChildren, textTransform }: Props) {
  const entry = registry[id];
  if (!entry) {
    return <span className="ref ref--unknown" title={`Unknown reference: ${id}`}>[?:{id}]</span>;
  }

  const { isEquation, isSection, isChapter, isAlgoLine } = refKind(entry);
  const algo = isAlgoLine ? algoContext(entry, showChildren) : null;
  const lineRange = algo?.lineRange;

  let label: string;
  if (isEquation) {
    label = `(${entry.label ?? entry.number})`;
  } else if (isSection) {
    label = `§${entry.number}`;
  } else if (isChapter) {
    label = entry.label ?? (typeof entry.number === 'string' ? `Appendix ${entry.number}` : `Chapter ${entry.number}`);
  } else if (isAlgoLine) {
    const algoRef = (entry as any).algoLabel ?? `Algorithm ${(entry as any).algoNumber}`;
    label = entry.label ?? (short ? lineRange : `${algoRef}, ${lineRange}`);
  } else {
    label = entry.label ?? ((entry.type === 'Definition' || (entry as any).refByTitle) && entry.title
      ? entry.title
      : `${entry.type} ${entry.number}`);
  }

  if ((entry as any).draft) {
    // Hidden draft content: show the label, but no link or tooltip.
    const text = altLabel ?? (useEnvNum ? `${entry.type} ${entry.number}` : label);
    return <span className="ref ref--draft" dangerouslySetInnerHTML={{ __html: renderInlineMath(textTransform ? applyTextTransform(text, textTransform) : text) }} />;
  }

  const shell = tooltipShell(entry);
  // The same line reference can be shown with or without its block.
  const tooltipKey = algo?.childrenView ? `${id}|children` : id;

  const displayText = altLabel ?? (
    useTitle && entry.title ? entry.title :
    useEnvNum ? `${entry.type} ${entry.number}` :
    label
  );
  const displayHTML = renderInlineMath(textTransform ? applyTextTransform(displayText, textTransform) : displayText);

  return (
    <span className="ref" {...(entry.type === 'Figure' ? { 'data-figure-id': entry.id } : {})}>
      <a href={entry.href} className="ref-link" dangerouslySetInnerHTML={{ __html: displayHTML }} />
      {/* Filled in the browser, so leave it without children */}
      <span
        className={shell.className}
        style={shell.style as React.CSSProperties}
        data-ref-tooltip={tooltipKey}
      />
    </span>
  );
}
