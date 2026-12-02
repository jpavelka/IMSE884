import { defineConfig } from 'astro/config';
import { mathBook } from 'astro-math-book';
import { katexMacros } from './katex-macros.ts';
import { symbols } from './symbols.ts';
import { manifest as siteManifest } from './src/manifest.ts';
import { SITE_URL, BASE_PATH } from './config.ts';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

const MANIFEST = JSON.stringify(siteManifest);

function serveManifest(req, res, next) {
  if (req.url !== `${BASE_PATH}/manifest.webmanifest`) return next();
  const buf = Buffer.from(MANIFEST);
  res.writeHead(200, { 'Content-Type': 'application/manifest+json', 'Content-Length': buf.length });
  res.end(buf);
}

// Dev server only: send the bare root to the base path instead of Astro's
// "your base path is set to …" 404 page. Astro puts its own base-path check at
// the front of the middleware stack, so ours is put ahead of it once the server
// is listening (after every plugin has registered its middleware).
// (`astro preview` ignores user Vite plugins, so this can't apply there.)
function redirectRootToBase(req, res, next) {
  const path = req.url.split('?')[0];
  if (path !== '/' && path !== '/index.html') return next();
  res.writeHead(302, { Location: `${BASE_PATH}/` });
  res.end();
}

function addRootRedirect(server) {
  if (!BASE_PATH) return;
  const install = () => server.middlewares.stack.unshift({ route: '', handle: redirectRootToBase });
  if (server.httpServer?.listening) install();
  else server.httpServer?.once('listening', install);
}

function manifestPlugin() {
  return {
    name: 'manifest-json',
    configureServer(server) {
      addRootRedirect(server);
      server.middlewares.use(serveManifest);
    },
    configurePreviewServer(server) { server.middlewares.use(serveManifest); },
  };
}

export default defineConfig({
  site: SITE_URL,
  base: BASE_PATH || '/',
  markdown: {
    shikiConfig: {
      themes: { light: 'github-light', dark: 'github-dark' },
    },
  },
  vite: {
    resolve: {
      alias: {
        '@': join(__dirname, 'src'),
      },
    },
    plugins: [
      manifestPlugin(),
    ],
  },
  integrations: [
    mathBook({ katexMacros, symbols, bookSlug: 'sample', contentDir: 'content', urlBase: BASE_PATH, symbolsSlug: 'notation', bibliographyHref: `${BASE_PATH}/references` }),
  ],
});
