/** Shared parsing of <Revisit> tags in MDX source. */

import { createHash } from 'node:crypto';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';

const processor = unified().use(remarkParse).use(remarkMdx).use(remarkMath).use(remarkGfm);

/** Every <Revisit> node in an MDX file, in document order. Positions match `source`. */
export function findRevisits(source) {
  // Blank out frontmatter with spaces, so lines and offsets stay correct
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---/, (m) => m.replace(/[^\r\n]/g, ' '));
  const found = [];
  visit(processor.parse(body), ['mdxJsxFlowElement', 'mdxJsxTextElement'], (node) => {
    if (node.name === 'Revisit') found.push(node);
  });
  return found;
}

export function reasonOf(node) {
  const value = node.attributes.find((a) => a.name === 'reason')?.value;
  // String attribute, or the source of a {expression}
  return typeof value === 'string' ? value : value?.value;
}

/** Fingerprint of a whole tag, contents included. */
export function revisitHash(source, node) {
  const text = source.slice(node.position.start.offset, node.position.end.offset);
  return createHash('sha1').update(text).digest('hex').slice(0, 12);
}

/**
 * Removes one <Revisit> tag, keeping what it wraps. `index` is its place among
 * the file's tags and `hash` its fingerprint when the page was rendered.
 * Returns null if the tag can no longer be identified.
 */
export function unwrapRevisit(source, { index, hash }) {
  const nodes = findRevisits(source);
  const matches = (n) => n && revisitHash(source, n) === hash;
  let node = nodes[index];
  if (!matches(node)) {
    const others = nodes.filter(matches);
    if (others.length !== 1) return null;
    node = others[0];
  }
  const { start, end } = node.position;
  const { children } = node;
  const inner = children.length
    ? source.slice(children[0].position.start.offset, children.at(-1).position.end.offset)
    : '';
  return source.slice(0, start.offset) + inner + source.slice(end.offset);
}
