/**
 * Where each bibliography key is cited. `remarkCiteAnchors` gives every <Cite>
 * an id, and `findCitations` lists links to those ids for <Bibliography>.
 * Both number cites with `walkCites`, so their ids agree.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import { findDraftMarker } from './drafts.mjs';

const processor = unified().use(remarkParse).use(remarkMdx).use(remarkMath).use(remarkGfm);

/** Visits headings and <Cite>s in document order. */
function walkCites(tree, { onHeading, onCite }) {
  const counts = new Map();
  (function walk(node, inFootnote) {
    if (node.type === 'heading') onHeading?.(node);
    if (node.name === 'Cite') {
      const key = node.attributes.find((a) => a.name === 'id')?.value;
      if (typeof key === 'string' && key) {
        const n = (counts.get(key) ?? 0) + 1;
        counts.set(key, n);
        onCite(node, { key, anchor: `cite-${key}-${n}`, inFootnote });
      }
    }
    const footnote = inFootnote || node.name === 'Footnote' || node.name === 'FootnoteBody';
    node.children?.forEach((child) => walk(child, footnote));
  })(tree, false);
}

/** Remark plugin: passes each <Cite> its id as the `anchor` prop. */
export function remarkCiteAnchors() {
  return (tree) => walkCites(tree, {
    onCite: (node, { anchor }) => node.attributes.push({ type: 'mdxJsxAttribute', name: 'anchor', value: anchor }),
  });
}

/** Heading text, keeping $math$ and leaving out comments and footnotes. */
function headingText(node) {
  if (node.type === 'text' || node.type === 'inlineCode') return node.value;
  if (node.type === 'inlineMath') return `$${node.value}$`;
  if (node.name === 'Footnote') return '';
  return (node.children ?? []).map(headingText).join('');
}

function field(frontmatter, name) {
  return frontmatter.match(new RegExp(`^${name}:[ \\t]*(.*?)[ \\t]*$`, 'm'))?.[1].replace(/^(["'])(.*)\1$/, '$2');
}

/**
 * Returns the content files read and, for each cited key, a `{ href, label }`
 * per citation in book order. Drafts are left out unless shown.
 */
export function findCitations(contentDir, { showDrafts = false, chapterBase = '' } = {}) {
  const files = readdirSync(contentDir, { recursive: true })
    .filter((f) => f.endsWith('.mdx'))
    .sort()
    .map((f) => join(contentDir, f));
  const citations = {};

  for (const file of files) {
    const source = readFileSync(file, 'utf-8');
    const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/);
    const frontmatter = match?.[1] ?? '';
    if (!showDrafts && field(frontmatter, 'draft') === 'true') continue;

    const tree = processor.parse(source.slice(match?.[0].length ?? 0));
    const marker = findDraftMarker(tree.children);
    if (!showDrafts && marker !== -1) tree.children.length = marker;

    const chapter = field(frontmatter, 'chapter');
    const title = field(frontmatter, 'title') ?? '';
    const slug = relative(contentDir, file).replace(/\.mdx$/i, '').toLowerCase();
    const top = chapter ? `${/^\d+$/.test(chapter) ? 'Chapter' : 'Appendix'} ${chapter}: ${title}` : title;

    // Mirrors the CSS counters that number the headings on the page
    let section = 0;
    let subsection = 0;
    let place = top;

    walkCites(tree, {
      onHeading(node) {
        if (node.depth === 2) { section++; subsection = 0; }
        else if (node.depth === 3) subsection++;
        else return;
        const number = node.depth === 2 ? `${chapter}.${section}` : `${chapter}.${section}.${subsection}`;
        place = `${chapter ? `§${number} ` : ''}${headingText(node).trim()}`;
      },
      onCite(_node, { key, anchor, inFootnote }) {
        (citations[key] ??= []).push({
          href: `${chapterBase.replace(/\/$/, '')}/${slug}#${anchor}`,
          label: inFootnote ? `${place} (footnote)` : place,
        });
      },
    });
  }

  // Tell apart several citations from the same place
  for (const list of Object.values(citations)) {
    const seen = new Map();
    for (const item of list) {
      const n = (seen.get(item.label) ?? 0) + 1;
      seen.set(item.label, n);
      if (n > 1) item.label += ` [${n}]`;
    }
  }

  return { files, citations };
}
