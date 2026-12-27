import { relative } from 'node:path';
import { visit } from 'unist-util-visit';
import { reasonOf, revisitHash } from './revisit-source.mjs';

/**
 * Marks each <Revisit> written inside a line of text with an `inline` prop, so
 * it renders as a highlight and not as a box. In dev, also gives every tag a
 * `devSource` prop saying where it came from, for its "remove" button.
 */
export function remarkRevisit({ dev = false, getContentDir } = {}) {
  return (tree, file) => {
    let index = 0;
    visit(tree, ['mdxJsxFlowElement', 'mdxJsxTextElement'], (node) => {
      if (node.name !== 'Revisit') return;
      if (node.type === 'mdxJsxTextElement') {
        node.attributes.push({ type: 'mdxJsxAttribute', name: 'inline', value: null });
      }
      if (dev && file.path && node.position) {
        const value = JSON.stringify({
          file: relative(getContentDir(), file.path),
          index: index++,
          hash: revisitHash(String(file.value), node),
          reason: reasonOf(node),
        });
        node.attributes.push({ type: 'mdxJsxAttribute', name: 'devSource', value });
      }
    });
  };
}
