import type { ReactNode } from 'react';
import { renderInlineMath } from './renderInlineMath';

interface RevisitProps {
  reason?: string;
  children: ReactNode;
}

/** Marks a block to come back to. `revisitWarningsIntegration` warns about each one at build time. */
export function Revisit({ reason, children }: RevisitProps) {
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
