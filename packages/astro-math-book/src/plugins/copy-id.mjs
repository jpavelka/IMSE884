/**
 * Astro integration, dev server only: Ctrl + right-click copies the id of an
 * element (see copy-id-client.js). Serves the registry that the client reads.
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROUTE = '/__copy-id-registry';

const CLIENT = fileURLToPath(new URL('./copy-id-client.js', import.meta.url));

export function copyIdIntegration({ getRegistryPath }) {
  return {
    name: 'astro-math-book-copy-id',
    hooks: {
      'astro:config:setup': ({ config, command, injectScript, updateConfig }) => {
        if (command !== 'dev') return;
        const url = config.base.replace(/\/$/, '') + ROUTE;
        injectScript('page', `import { initCopyId } from ${JSON.stringify(CLIENT)};
initCopyId(${JSON.stringify(url)});`);
        updateConfig({
          vite: {
            plugins: [{
              name: 'astro-math-book-copy-id',
              configureServer(server) {
                server.middlewares.use((req, res, next) => {
                  if (!req.url.split('?')[0].endsWith(ROUTE)) return next();
                  try {
                    const registry = readFileSync(getRegistryPath(), 'utf-8');
                    res.setHeader('Content-Type', 'application/json');
                    res.end(registry);
                  } catch (error) {
                    res.writeHead(500);
                    res.end(error.message);
                  }
                });
              },
            }],
          },
        });
      },
    },
  };
}
