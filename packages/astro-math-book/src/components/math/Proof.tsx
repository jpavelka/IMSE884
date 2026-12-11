import type { ReactNode } from 'react';

import registryJson from 'virtual:astro-math-book/registry';
import { tooltipShell } from '../../lib/refTooltip';

const registry = registryJson;

interface Props {
  for?: string;
  sketch?: boolean;
  children: ReactNode;
}

export function Proof({ for: forId, sketch, children }: Props) {
  const word = sketch ? 'Proof Sketch' : 'Proof';
  let label: ReactNode = <em>{word}.</em>;

  if (forId) {
    const entry = registry[forId];
    if (entry) {
      const shell = tooltipShell(entry);

      label = (
        <em>
          {word} of{' '}
          <span className="ref">
            <a href={entry.href} className="ref-link">{entry.type} {entry.number}</a>
            <span
              className={shell.className}
              style={shell.style as React.CSSProperties}
              data-ref-tooltip={forId}
            />
          </span>.
        </em>
      );
    } else {
      label = <em>{word} of [?:{forId}].</em>;
    }
  }

  return (
    <div className={`math-env math-env--proof${sketch ? ' math-env--proof-sketch' : ''}`} id={forId ? `proof-of-${forId}` : undefined}>
      <div className="math-env-label">{label}</div>
      <div className="math-env-body">{children}</div>
    </div>
  );
}
