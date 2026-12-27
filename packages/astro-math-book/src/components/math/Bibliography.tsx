
import bibliographyJson from 'virtual:astro-math-book/bibliography';

import citations from 'virtual:astro-math-book/citations';
import { renderInlineMath } from './renderInlineMath';

const bibliography = bibliographyJson;

interface Props {
  citeIds?: string[];
  /** BibTeX entry types to include, e.g. ['book']. All types if omitted. */
  types?: string[];
  /** Only list entries that are cited somewhere in the book. */
  citedOnly?: boolean;
}

export function Bibliography({ citeIds, types, citedOnly }: Props) {
  const all = Object.values(bibliography);
  const entries = all
    .filter(e => citeIds == null || citeIds.includes(e.key))
    .filter(e => !citedOnly || e.key in citations)
    .filter(e => types == null || types.includes(e.type))
    .sort((a, b) => a.sortKey.localeCompare(b.sortKey));

  if (entries.length === 0) return null;

  return (
    <div className="bibliography">
      {entries.map(entry => {
        const sites = citations[entry.key] ?? [];
        return (
          <div key={entry.key} id={`bib-${entry.key}`} className={`bib-entry${entry.image ? ' bib-entry--with-image' : ''}`}>
            {entry.image && <img src={entry.image} alt="" className="bib-entry-img" />}
            <div>
              <span dangerouslySetInnerHTML={{ __html: entry.formatted }} />
              {sites.length > 0 && (
                <details className="bib-cites" data-pagefind-ignore="">
                  <summary>See references ({sites.length})</summary>
                  <ul>
                    {sites.map(site => (
                      <li key={site.href}>
                        <a href={site.href} dangerouslySetInnerHTML={{ __html: renderInlineMath(site.label) }} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
