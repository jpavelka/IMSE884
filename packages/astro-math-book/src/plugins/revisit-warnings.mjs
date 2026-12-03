/**
 * Astro integration: warns once per <Revisit> block in the MDX content
 * during production builds, with its file, line and reason.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import { visit } from 'unist-util-visit';

const processor = unified().use(remarkParse).use(remarkMdx).use(remarkMath).use(remarkGfm);

function reasonOf(node) {
  const value = node.attributes.find((a) => a.name === 'reason')?.value;
  // String attribute, or the source of a {expression}
  return typeof value === 'string' ? value : value?.value;
}

function findRevisits(source) {
  // Blank out frontmatter, keeping its newlines so line numbers stay correct
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---/, (m) => m.replace(/[^\n]/g, ''));
  const found = [];
  visit(processor.parse(body), ['mdxJsxFlowElement', 'mdxJsxTextElement'], (node) => {
    if (node.name === 'Revisit') {
      found.push({ line: node.position?.start.line, reason: reasonOf(node) });
    }
  });
  return found;
}

export function revisitWarningsIntegration({ contentDir }) {
  let projectRoot = '';
  return {
    name: 'astro-math-book-revisit',
    hooks: {
      'astro:config:done': ({ config }) => {
        projectRoot = fileURLToPath(config.root);
      },
      // After the build, so the warnings aren't buried under page output
      'astro:build:done': ({ logger }) => {
        const dir = join(projectRoot, contentDir);
        const files = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.mdx')).sort();
        for (const file of files) {
          const path = join(dir, file);
          for (const { line, reason } of findRevisits(readFileSync(path, 'utf-8'))) {
            logger.warn(`${relative(projectRoot, path)}:${line} ${reason ?? '(no reason given)'}`);
          }
        }
      },
    },
  };
}
