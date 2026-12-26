import type { ReactNode } from 'react';
import { renderInlineMath } from './renderInlineMath';

interface RevisitProps {
  reason?: string;
  /** Set automatically when the tag sits inside a line of text. */
  inline?: boolean;
  children: ReactNode;
}

/** Marks a block to come back to. `revisitWarningsIntegration` warns about each one at build time. */
export function Revisit({ reason, inline, children }: RevisitProps) {
  if (inline) {
    return (
      <span className="revisit-inline">
        {children}
        <span className="revisit-marker" tabIndex={0} data-pagefind-ignore="">
          Revisit
          {reason && <span className="revisit-reason" dangerouslySetInnerHTML={{ __html: renderInlineMath(reason) }} />}
        </span>
      </span>
    );
  }
  return (
    <div className="revisit">
      <div className="revisit-header" data-pagefind-ignore="">
        <span className="revisit-label">Revisit</span>
        {reason && <span dangerouslySetInnerHTML={{ __html: renderInlineMath(reason) }} />}
      </div>
      <div className="revisit-body">{children}</div>
    </div>
  );
}
