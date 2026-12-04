// `astro preview`, plus a redirect from the bare root to the base path.
// Astro's preview server ignores user Vite plugins, so the redirect used by the
// dev server can't apply here and has to be added to the running server.
import { parseArgs } from 'node:util';
import { fileURLToPath } from 'node:url';
import { preview } from 'astro';
import { BASE_PATH } from '../config.ts';

const { values } = parseArgs({
  options: { port: { type: 'string' }, host: { type: 'boolean' }, open: { type: 'boolean' } },
});

const server = await preview({
  root: fileURLToPath(new URL('..', import.meta.url)),
  server: {
    ...(values.port && { port: Number(values.port) }),
    ...(values.host && { host: true }),
    ...(values.open && { open: true }),
  },
});

if (BASE_PATH) {
  const handlers = server.server.listeners('request');
  server.server.removeAllListeners('request');
  server.server.on('request', (req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/' || path === '/index.html') {
      res.writeHead(302, { Location: `${BASE_PATH}/` });
      res.end();
      return;
    }
    for (const handler of handlers) handler.call(server.server, req, res);
  });
}
