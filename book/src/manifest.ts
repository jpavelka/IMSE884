import { SITE_TITLE, SITE_TITLE_SHORT, DESCRIPTION } from '../config.ts';
import { BASE_PATH } from '../config.ts';

export const manifest = {
  name: SITE_TITLE,
  short_name: SITE_TITLE_SHORT,
  description: DESCRIPTION,
  theme_color: '#ffffff',
  background_color: '#1e293b',
  display: 'standalone',
  start_url: `${BASE_PATH}/`,
  icons: [
    { src: `${BASE_PATH}/icon-192.png`, sizes: '192x192', type: 'image/png' },
    { src: `${BASE_PATH}/icon-512.png`, sizes: '512x512', type: 'image/png' },
    { src: `${BASE_PATH}/icon-maskable-512.png`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
} as const;
