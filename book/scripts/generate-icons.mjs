// Renders the raster icons from public/favicon.svg, the single source for the artwork.
import sharp from 'sharp';
import { readFileSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '../public');

// Drop the dark-mode styles: raster icons are always black on white.
const svg = readFileSync(join(OUT, 'favicon.svg'), 'utf8')
  .replace(/<style>[\s\S]*?<\/style>/, '')
  .replace('<g ', '<g stroke="#000" ');

// A square PNG with the drawing centred, filling `scale` of the width, on white.
async function png(size, scale) {
  const inner = Math.round(size * scale);
  const art = await sharp(Buffer.from(svg.replace('<svg ', `<svg width="${inner}" height="${inner}" `)))
    .png()
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: '#fff' } })
    .composite([{ input: art, gravity: 'centre' }])
    .png()
    .toBuffer();
}

// An .ico file is a small directory followed by the image; PNG data is allowed.
function ico(size, data) {
  const header = Buffer.alloc(22);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // image count
  header[6] = size;
  header[7] = size;
  header.writeUInt16LE(1, 10); // colour planes
  header.writeUInt16LE(32, 12); // bits per pixel
  header.writeUInt32LE(data.length, 14);
  header.writeUInt32LE(header.length, 18); // image offset
  return Buffer.concat([header, data]);
}

const files = {
  'favicon.ico': ico(32, await png(32, 1)),
  'apple-touch-icon.png': await png(180, 0.8),
  'icon-192.png': await png(192, 0.85),
  'icon-512.png': await png(512, 0.85),
  // Maskable icons get cropped to a circle or similar, so leave a wide margin.
  'icon-maskable-512.png': await png(512, 0.56),
};
for (const [name, data] of Object.entries(files)) writeFileSync(join(OUT, name), data);
console.log(`Generated ${Object.keys(files).join(', ')}`);
