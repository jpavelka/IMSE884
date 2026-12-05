import type { ReactNode } from 'react';
import { InteractiveNote } from './InteractiveNote';

interface Props {
  children?: ReactNode;
  /** Show the standard "see it on the website" message, after any children. */
  interactiveNote?: boolean;
  /** Link target for the message. Filled in at build time by remark-interactive-notes. */
  href?: string;
}

export function PrintFallback({ children, interactiveNote = false, href }: Props) {
  return (
    <div className="print-fallback">
      {children}
      {interactiveNote && <InteractiveNote lead="Interactive content not available - see it on" linkText="the website" href={href} />}
    </div>
  );
}
