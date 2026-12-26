import { visit } from 'unist-util-visit';

/**
 * Marks each <Revisit> written inside a line of text with an `inline` prop, so
 * it renders as a highlight and not as a box.
 */
export function remarkRevisit() {
  return (tree) => {
    visit(tree, 'mdxJsxTextElement', (node) => {
      if (node.name === 'Revisit') {
        node.attributes.push({ type: 'mdxJsxAttribute', name: 'inline', value: null });
      }
    });
  };
}
