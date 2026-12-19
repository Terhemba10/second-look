// Builds every PNG from public/logo-icon.svg. Run: npm run icons
import { readFileSync, writeFileSync } from 'node:fs';
import opentype from 'opentype.js';
import sharp from 'sharp';

const svg = readFileSync('public/logo-icon.svg', 'utf8');
const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
const render = (source, size) => sharp(Buffer.from(source), { density: (72 * size) / 120 }).resize(size, size);

for (const size of [16, 32, 48]) await render(svg, size).png().toFile(`public/favicon-${size}.png`);
for (const size of [192, 512]) await render(svg, size).png().toFile(`public/icon-${size}.png`);
await render(svg, 80).png().toFile('public/email-logo.png');
// iOS rounds the corners itself, so the tile colour fills the whole square.
await render(svg, 180).flatten({ background: '#12294D' }).png().toFile('public/apple-touch-icon.png');

// Maskable: full-bleed navy, rings scaled so they stay inside the central 60%. Shapes and colours are unchanged.
const rings = inner.replace(/<rect[^>]*\/>/, '');
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#12294D"/><g transform="translate(60 60) scale(0.8) translate(-60 -60)">${rings}</g></svg>`;
for (const size of [192, 512]) await render(maskable, size).png().toFile(`public/icon-maskable-${size}.png`);

// favicon.ico: a small container holding the three PNG sizes.
const pngs = [16, 32, 48].map((size) => ({ size, data: readFileSync(`public/favicon-${size}.png`) }));
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach(({ size, data }, i) => {
  const at = 6 + 16 * i;
  head.writeUInt8(size, at);
  head.writeUInt8(size, at + 1);
  head.writeUInt16LE(1, at + 4);
  head.writeUInt16LE(32, at + 6);
  head.writeUInt32LE(data.length, at + 8);
  head.writeUInt32LE(offset, at + 12);
  offset += data.length;
});
writeFileSync('public/favicon.ico', Buffer.concat([head, ...pngs.map((p) => p.data)]));

// Share image: the words are turned into outlines from the bundled Inter files, so any machine renders them the same.
const font = (weight) => {
  const bytes = readFileSync(`node_modules/@fontsource/inter/files/inter-latin-${weight}-normal.woff`);
  return opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
};
const regular = font(400);
const bold = font(700);
const words = (face, text, x, y, size, fill) => `<path fill="${fill}" d="${face.getPath(text, x, y, size).toPathData(2)}"/>`;
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#12294D"/>
<svg x="130" y="195" width="240" height="240" viewBox="0 0 120 120">${inner.replace('fill="#12294D"/>', 'fill="#12294D" stroke="#3A5A8C" stroke-width="2"/>')}</svg>
${words(regular, 'Second', 440, 325, 108, '#FFFFFF')}
${words(bold, 'Look', 440 + regular.getAdvanceWidth('Second ', 108), 325, 108, '#FFFFFF')}
${words(regular, 'A calm second opinion', 445, 405, 44, '#C3D0E6')}
</svg>`;
await sharp(Buffer.from(og)).png().toFile('public/og-image.png');

writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'Second Look', short_name: 'Second Look', description: 'A calm second opinion before you send money.',
  start_url: '/', display: 'standalone', background_color: '#F6F8FB', theme_color: '#12294D',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2) + '\n');
console.log('Icons written to public/');
