/**
 * Astro integration, dev server only: handles the "remove" button on each
 * <Revisit> (see revisit-client.js) by deleting the tag from its MDX file and keeping the contents.
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { unwrapRevisit } from './revisit-source.mjs';

const ROUTE = '/__revisit-remove';

const CLIENT = fileURLToPath(new URL('./revisit-client.js', import.meta.url));

/** True unless the request comes from another site. */
function sameOrigin(req) {
  const { origin, host, 'sec-fetch-site': site } = req.headers;
  // Requiring JSON makes browsers preflight a request from another origin
  if (req.headers['content-type'] !== 'application/json') return false;
  // The browser's own verdict. It holds behind a proxy such as Cloud Shell's,
  // where Origin is the public address and Host is the local one.
  if (site) return site === 'same-origin';
  return !origin || new URL(origin).host === host;
}

function handle(getContentDir) {
  return (req, res, next) => {
    if (req.method !== 'POST' || !req.url.split('?')[0].endsWith(ROUTE)) return next();
    const reply = (status, message = '') => { res.writeHead(status); res.end(message); };
    if (!sameOrigin(req)) return reply(403, 'Cross-origin request');

    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', () => {
      try {
        const { file, index, hash } = JSON.parse(body);
        const dir = resolve(getContentDir());
        const path = resolve(dir, file);
        if (!path.startsWith(dir + sep) || !path.endsWith('.mdx')) return reply(400, 'Not a content file');
        const updated = unwrapRevisit(readFileSync(path, 'utf-8'), { index, hash });
        if (updated === null) return reply(409, 'The file has changed; reload the page and try again.');
        writeFileSync(path, updated);
        reply(204);
      } catch (error) {
        reply(500, error.message);
      }
    });
  };
}

export function revisitRemoveIntegration({ getContentDir }) {
  return {
    name: 'astro-math-book-revisit-remove',
    hooks: {
      'astro:config:setup': ({ config, command, injectScript, updateConfig }) => {
        if (command !== 'dev') return;
        const url = config.base.replace(/\/$/, '') + ROUTE;
        injectScript('page', `import { initRevisitTools } from ${JSON.stringify(CLIENT)};
initRevisitTools(${JSON.stringify(url)});`);
        updateConfig({
          vite: {
            plugins: [{
              name: 'astro-math-book-revisit-remove',
              configureServer(server) { server.middlewares.use(handle(getContentDir)); },
            }],
          },
        });
      },
    },
  };
}
