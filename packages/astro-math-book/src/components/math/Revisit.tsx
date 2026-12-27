import type { ReactNode } from 'react';
import { renderInlineMath } from './renderInlineMath';

interface RevisitProps {
  reason?: string;
  /** Set automatically when the tag sits inside a line of text. */
  inline?: boolean;
  /** Set automatically in dev: where the tag is, for the "remove" button. */
  devSource?: string;
  children: ReactNode;
}

/** Marks a block to come back to. `revisitWarningsIntegration` warns about each one at build time. */
export function Revisit({ reason, inline, devSource, children }: RevisitProps) {
  const remove = devSource && (
    <button
      type="button"
      className="revisit-remove"
      data-revisit-source={devSource}
      data-pagefind-ignore=""
      title="Remove this Revisit tag from the MDX file, keeping its contents"
    >
      ✕ remove
    </button>
  );

  if (inline) {
    return (
      <span className="revisit-inline">
        {children}
        <span className="revisit-marker" tabIndex={0} data-pagefind-ignore="">
          Revisit
          {reason && <span className="revisit-reason" dangerouslySetInnerHTML={{ __html: renderInlineMath(reason) }} />}
        </span>
        {remove}
      </span>
    );
  }
  return (
    <div className="revisit">
      <div className="revisit-header" data-pagefind-ignore="">
        <span className="revisit-label">Revisit</span>
        {reason && <span dangerouslySetInnerHTML={{ __html: renderInlineMath(reason) }} />}
        {remove}
      </div>
      <div className="revisit-body">{children}</div>
    </div>
  );
}
