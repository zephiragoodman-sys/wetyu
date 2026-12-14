// Generates the app icons from one SVG: a sun-and-moon mark in moss ink on herbarium paper.
import sharp from 'sharp';
import { mkdirSync, writeFileSync } from 'node:fs';

const mark = (scale) => {
  // Mark drawn in a 512 box, scaled around the center so maskable icons keep a safe zone.
  const t = `translate(256 256) scale(${scale}) translate(-226 -256)`;
  const rays = [1, 2, 3, 4, 5, 6].map((i) => {
    const a = (i * Math.PI) / 4;
    const x1 = 210 + Math.cos(a) * 120, y1 = 256 + Math.sin(a) * 120;
    const x2 = 210 + Math.cos(a) * 158, y2 = 256 + Math.sin(a) * 158;
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>`;
  }).join('');
  return `<g transform="${t}">
    <g stroke="#4a6138" stroke-width="22" stroke-linecap="round">${rays}</g>
    <circle cx="210" cy="256" r="92" fill="#4a6138"/>
    <circle cx="330" cy="236" r="96" fill="#f1e9d6"/>
    <circle cx="330" cy="236" r="80" fill="#c98a8f"/>
    <circle cx="370" cy="206" r="74" fill="#f1e9d6"/>
  </g>`;
};

const svg = (scale, rounded) => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" ${rounded ? 'rx="112"' : ''} fill="#f1e9d6"/>
  ${mark(scale)}
</svg>`;

mkdirSync('public', { recursive: true });
const out = [
  ['public/pwa-192.png', 192, 0.9, false],
  ['public/pwa-512.png', 512, 0.9, false],
  ['public/maskable-512.png', 512, 0.68, false],
  ['public/apple-touch-icon.png', 180, 0.82, false],
];
for (const [file, size, scale, rounded] of out) {
  await sharp(Buffer.from(svg(scale, rounded))).resize(size, size).png().toFile(file);
}
writeFileSync('public/favicon.svg', svg(0.9, true));
console.log('icons written');
