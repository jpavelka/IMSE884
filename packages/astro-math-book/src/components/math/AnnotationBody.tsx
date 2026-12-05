import React from 'react';
import { FootnoteBody } from './FootnoteBody';

/** Rich footnote body for an <AnnotatedAlign> row. `number` is injected by the remark plugin. */
export function AnnotationBody({ children, number }: { children?: React.ReactNode; row: number; number?: number }) {
  return <FootnoteBody number={number}>{children}</FootnoteBody>;
}
