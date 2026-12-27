import { generateSW } from 'workbox-build';

const { count, size } = await generateSW({
  swDest: 'dist/sw.js',
  globDirectory: 'dist',
  globPatterns: [
    '**/*.{html,js,css,woff,woff2,ico,png,jpg,svg,webp,webmanifest}',
    'ref-tooltips.json',
    'pagefind/**',
  ],
  // The default (2 MiB) leaves larger files out of the offline cache.
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  skipWaiting: true,
  clientsClaim: true,
});

console.log(`Generated SW: ${count} precache entries, ${(size / 1024).toFixed(1)} KB total.`);
