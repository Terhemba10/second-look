// Builds every PNG from public/logo-icon.svg. Run: npm run icons
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';

const svg = readFileSync('public/logo-icon.svg', 'utf8');
const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
const render = (source, size) => sharp(Buffer.from(source), { density: (72 * size) / 120 }).resize(size, size);

for (const size of [16, 32, 48]) await render(svg, size).png().toFile(`public/favicon-${size}.png`);
for (const size of [192, 512]) await render(svg, size).png().toFile(`public/icon-${size}.png`);
await render(svg, 80).png().toFile('public/email-logo.png');
// iOS rounds the corners itself, so the tile colour fills the whole square.
await render(svg, 180).flatten({ background: '#0F5C6E' }).png().toFile('public/apple-touch-icon.png');

// Maskable: full-bleed teal, artwork scaled into the central safe zone. Shapes and colours are unchanged.
const maskable = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="#0F5C6E"/><g transform="translate(18 18) scale(0.7)">${inner}</g></svg>`;
for (const size of [192, 512]) await render(maskable, size).png().toFile(`public/icon-maskable-${size}.png`);

const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
<rect width="1200" height="630" fill="#FFFFFF"/>
<svg x="170" y="215" width="200" height="200" viewBox="0 0 120 120">${inner}</svg>
<g font-family="Segoe UI, Arial, sans-serif" fill="#0F3D4A">
<text x="430" y="320" font-size="104"><tspan font-weight="400">Second</tspan><tspan font-weight="500" dx="28">Look</tspan></text>
<text x="434" y="395" font-size="44" fill="#4B6B75">A calm second opinion</text></g></svg>`;
await sharp(Buffer.from(og)).png().toFile('public/og-image.png');

writeFileSync('public/manifest.webmanifest', JSON.stringify({
  name: 'Second Look', short_name: 'Second Look', description: 'A calm second opinion before you send money.',
  start_url: '/', display: 'standalone', background_color: '#FFFFFF', theme_color: '#0F5C6E',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
    { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2) + '\n');
console.log('Icons written to public/');
