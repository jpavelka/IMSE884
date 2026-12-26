import React from 'react';
import katex from 'katex';
import { katexMacros } from 'virtual:astro-math-book/katex-macros';
import { renderAnnotationText } from './renderInlineMath';
import { FootnoteBody } from './FootnoteBody';

export interface AlignRow {
  math: string;              // row content; use & as alignment separator (same as LaTeX align*)
  annotation?: string | React.ReactNode; // optional footnote on the row; supports $...$ inline math, [ref:id] cross-references, or any JSX
  body?: boolean;            // set true when annotation content comes from an <AnnotationBody row={i}> child
  id?: string;               // optional HTML anchor id for cross-referencing
  number?: string | number;  // injected automatically by the remark plugin; can be overridden
  label?: string;            // custom label shown instead of number (e.g. "★")
  fnNumber?: number;         // footnote number of the annotation, injected by the remark plugin
}

function renderSeg(src: string, continuation = false): string {
  if (!src.trim()) return '';
  // Prepend {} on continuation segments so KaTeX sees a preceding atom and
  // applies the correct inter-atom spacing (e.g. \thickmuskip around =).
  const math = continuation ? `{}${src}` : src;
  return katex.renderToString(`\\displaystyle{${math}}`, {
    displayMode: false,
    throwOnError: false,
    macros: katexMacros,
  });
}

// Runs inline after the footnote bodies; no React hydration needed. Each body is
// copied into the panel under its row. Hovering the row's number button previews
// the panel; clicking pins it open until clicked again.
const toggleScript = `(function(){
  var b=document.currentScript.previousElementSibling;
  while(b&&!b.classList.contains('annot-align-block')) b=b.previousElementSibling;
  if(!b) return;
  b.querySelectorAll('[data-annot-toggle]').forEach(function(btn){
    var n=btn.dataset.annotToggle;
    var panel=b.querySelector('[data-annot-annotation="'+n+'"]');
    var body=document.querySelector('[data-fn-body="'+n+'"]');
    if(!panel||!body) return;
    panel.innerHTML=body.innerHTML;
    if(body.querySelector('.revisit,.revisit-inline')){
      btn.classList.add('has-revisit');
      // Real text rather than CSS content, so that find-in-page matches it.
      var flag=document.createElement('span');
      flag.className='revisit-flag';
      flag.setAttribute('data-pagefind-ignore','');
      flag.textContent=' Revisit';
      btn.querySelector('sup').appendChild(flag);
    }
    var pinned=false,hovered=false;
    function update(){
      var open=pinned||hovered;
      btn.classList.toggle('annot-align-btn--open',open);
      panel.hidden=!open;
      btn.setAttribute('aria-expanded',String(open));
    }
    // Mouse only: a tap also fires pointerenter, and should just pin or unpin.
    btn.addEventListener('pointerenter',function(e){
      if(e.pointerType==='mouse'){hovered=true;update();}
    });
    btn.addEventListener('pointerleave',function(){hovered=false;update();});
    btn.addEventListener('click',function(){
      pinned=!pinned;
      // Unpinning hides the panel even though the pointer is still on the button.
      if(!pinned) hovered=false;
      update();
    });
  });
})();`;

export function AnnotatedAlign({ id, rows = [], children }: { id?: string; rows?: AlignRow[]; children?: React.ReactNode }) {
  const maxCols = rows.reduce((m, r) => Math.max(m, r.math.split('&').length), 1);
  const hasAnnotations = rows.some(r => r.annotation || r.body);
  const hasNumbers = rows.some(r => r.number != null || r.label != null);

  // Layout: [1fr] [math cols…] [footnote?] [1fr] [number?]
  // The two 1fr spacers center the math content; number is pinned at the right edge.
  const fnColIdx = maxCols + 2;
  const numberColIdx = maxCols + (hasAnnotations ? 1 : 0) + 3;

  const colTemplate = [
    '1fr',
    ...Array.from({ length: maxCols }, () => 'max-content'),
    ...(hasAnnotations ? ['max-content'] : []),
    '1fr',
    ...(hasNumbers ? ['3.5rem'] : []),
  ].join(' ');

  return (
    <>
      <div className="annot-align-block" {...(id ? { id } : {})}>
        <div
          className="annot-align-grid"
          style={{
            gridTemplateColumns: colTemplate,
            '--annot-num-w': hasNumbers ? '3.5rem' : '0px',
          } as React.CSSProperties}
        >
          {rows.map((row, ri) => {
            const segs = row.math.split('&');
            const mathRow  = ri * 2 + 1;
            const annotRow = ri * 2 + 2;

            return (
              <React.Fragment key={ri}>
                {Array.from({ length: maxCols }, (_, ci) => (
                  <span
                    key={ci}
                    className={`annot-align-cell ${ci % 2 === 0 ? 'annot-align-cell--r' : 'annot-align-cell--l'}${ci > 0 && ci % 2 === 0 ? ' annot-align-cell--pair-r' : ''}`}
                    style={{ gridRow: mathRow, gridColumn: ci + 2 }}
                  >
                    {ci === 0 && row.id && (
                      <span id={row.id} className="subeq-anchor" />
                    )}
                    <span dangerouslySetInnerHTML={{ __html: renderSeg(segs[ci]?.trim() ?? '', ci > 0) }} />
                  </span>
                ))}

                {hasAnnotations && (
                  <span
                    className="annot-align-fn-cell"
                    style={{ gridRow: mathRow, gridColumn: fnColIdx }}
                  >
                    {(row.annotation || row.body) && (
                      // The id and footnote-marker class let the print script
                      // turn this button into an ordinary footnote link.
                      <span id={`fn-ref-${row.fnNumber}`}>
                        <button
                          className="footnote-marker annot-align-btn"
                          data-annot-toggle={row.fnNumber}
                          type="button"
                          aria-expanded="false"
                          aria-label={`Annotation ${row.fnNumber}`}
                        >
                          <sup>
                            <span className="annot-align-bracket">[</span>
                            {row.fnNumber}
                            <span className="annot-align-bracket">]</span>
                          </sup>
                        </button>
                      </span>
                    )}
                  </span>
                )}

                {hasNumbers && (
                  <span
                    className="annot-align-num"
                    style={{ gridRow: mathRow, gridColumn: numberColIdx }}
                  >
                    {(row.label ?? row.number) != null
                      ? `(${row.label ?? row.number})`
                      : ''}
                  </span>
                )}

                {(row.annotation || row.body) && (
                  <span
                    className="annot-align-annotation"
                    data-annot-annotation={row.fnNumber}
                    style={{ gridRow: annotRow, gridColumn: '1 / -1' }}
                    hidden
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
        {children}
      </div>
      {rows.map((row, ri) => row.annotation != null && (
        <FootnoteBody key={ri} number={row.fnNumber}>
          {typeof row.annotation === 'string'
            ? <span dangerouslySetInnerHTML={{ __html: renderAnnotationText(row.annotation) }} />
            : <span>{row.annotation}</span>}
        </FootnoteBody>
      ))}
      {hasAnnotations && (
        <script dangerouslySetInnerHTML={{ __html: toggleScript }} />
      )}
    </>
  );
}
