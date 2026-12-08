/**
 * Draft support.
 *
 * - Frontmatter `draft: true` marks a whole chapter as unfinished.
 * - `{/* draft-start *\/}` on its own line marks everything after it as unfinished.
 *
 * Drafts are shown in `astro dev` and hidden in `astro build` (website, search
 * index, registry and PDFs). Set INCLUDE_DRAFTS=1 to show them in a build too.
 */

import { visit } from 'unist-util-visit';

const MARKER_RE = /^\s*\/\*\s*draft-start\s*\*\/\s*$/;

/** True when drafts should be visible (dev server, or INCLUDE_DRAFTS set). */
export function shouldShowDrafts(command) {
  const env = process.env.INCLUDE_DRAFTS;
  return command === 'dev' || (!!env && env !== '0' && env !== 'false');
}

function isMarker(node) {
  if (node.type === 'mdxFlowExpression') return MARKER_RE.test(node.value);
  // A marker alone on its line can also be parsed as a paragraph holding one expression.
  return node.type === 'paragraph'
    && node.children?.length === 1
    && node.children[0].type === 'mdxTextExpression'
    && MARKER_RE.test(node.children[0].value);
}

/** Index of the top-level draft marker in an mdast children array, or -1. */
export function findDraftMarker(children) {
  return children.findIndex(isMarker);
}

/** Remark plugin: truncate at the marker (production) or show a divider (dev). */
export function remarkDrafts({ showDrafts = false } = {}) {
  return (tree, file) => {
    const idx = findDraftMarker(tree.children);
    if (idx === -1) return;
    if (!showDrafts) {
      tree.children.length = idx;
      return;
    }
    // Tell the layout which headings (document order) are draft, so the ToC can tag them.
    let before = 0;
    visit({ type: 'root', children: tree.children.slice(0, idx) }, 'heading', () => { before++; });
    file.data.astro ??= {};
    file.data.astro.frontmatter ??= {};
    file.data.astro.frontmatter.draftHeadingFrom = before;
    const divider = {
      type: 'mdxJsxFlowElement',
      name: 'div',
      attributes: [{ type: 'mdxJsxAttribute', name: 'className', value: 'draft-divider' }],
      children: [{ type: 'paragraph', children: [{ type: 'text', value: 'Draft: everything below is hidden in production builds' }] }],
    };
    // Wrap the rest of the file so CSS can draw a "draft" stripe down the margin beside it.
    const rest = tree.children.slice(idx + 1);
    const zone = {
      type: 'mdxJsxFlowElement',
      name: 'div',
      attributes: [{ type: 'mdxJsxAttribute', name: 'className', value: 'draft-zone' }],
      children: rest,
    };
    tree.children.splice(idx, tree.children.length - idx, divider, ...(rest.length ? [zone] : []));
  };
}

/** getCollection filter: drops draft chapters unless drafts are visible. */
export function notHiddenDraft(entry) {
  return !entry.data.draft || shouldShowDrafts(import.meta.env?.DEV ? 'dev' : 'build');
}
