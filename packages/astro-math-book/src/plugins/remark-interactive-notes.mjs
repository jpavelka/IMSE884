import { relative } from 'node:path';

const TARGETS = new Set(['PrintExtra', 'PrintFallback']);

/**
 * Gives each <PrintExtra interactiveNote> / <PrintFallback interactiveNote> an `href`
 * prop: the public URL of the page, anchored to the nearest enclosing element
 * that has an id (usually the figure). Without `siteUrl` no href is added.
 */
export function remarkInteractiveNotes({ siteUrl, chapterBase = '', getChaptersDir } = {}) {
  return (tree, vfile) => {
    const filePath = vfile?.path ?? vfile?.history?.[0];
    if (!siteUrl || !filePath) return;

    const slug = relative(getChaptersDir(), filePath).replace(/\.mdx$/i, '').toLowerCase();
    const pageUrl = new URL(`${chapterBase.replace(/\/$/, '')}/${slug}`, siteUrl).href;

    function walk(node, anchor) {
      const attrs = node.attributes ?? [];
      if (TARGETS.has(node.name) && attrs.some((a) => a.name === 'interactiveNote')) {
        const value = anchor ? `${pageUrl}#${anchor}` : pageUrl;
        attrs.push({ type: 'mdxJsxAttribute', name: 'href', value });
      }
      const id = attrs.find((a) => a.name === 'id')?.value;
      const childAnchor = typeof id === 'string' ? id : anchor;
      node.children?.forEach((child) => walk(child, childAnchor));
    }

    walk(tree, null);
  };
}
