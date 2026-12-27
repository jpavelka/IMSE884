/**
 * Astro integration: warns once per <Revisit> block in the MDX content
 * during production builds, with its file, line and reason.
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findRevisits, reasonOf } from './revisit-source.mjs';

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
          for (const node of findRevisits(readFileSync(path, 'utf-8'))) {
            logger.warn(`${relative(projectRoot, path)}:${node.position?.start.line} ${reasonOf(node) ?? '(no reason given)'}`);
          }
        }
      },
    },
  };
}
