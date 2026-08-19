#!/usr/bin/env node
/**
 * Writes one clearly-labelled SVG placeholder per category into both apps'
 * `public/placeholders/` folders.
 *
 * These are local assets on purpose: nothing in the catalogue depends on a
 * remote image host that could disappear. Replacing a placeholder is a matter
 * of uploading a real image in the admin dashboard, which points the product's
 * `product_images` row at Supabase Storage instead.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES } from './catalog-data.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const targets = [
  resolve(here, '..', 'apps', 'web', 'public', 'placeholders'),
  resolve(here, '..', 'apps', 'admin', 'public', 'placeholders'),
];

/** Simple line glyphs — recognisable at card size without being decorative noise. */
const GLYPHS = {
  cpu: '<rect x="-26" y="-26" width="52" height="52" rx="6"/><rect x="-13" y="-13" width="26" height="26" rx="3"/><path d="M-14-34v8M0-34v8M14-34v8M-14 26v8M0 26v8M14 26v8M-34-14h8M-34 0h8M-34 14h8M26-14h8M26 0h8M26 14h8"/>',
  gpu: '<rect x="-38" y="-22" width="76" height="40" rx="5"/><circle cx="-16" cy="-2" r="11"/><circle cx="14" cy="-2" r="11"/><path d="M-30 18v10M-10 18v10M10 18v10M30 18v10"/>',
  ram: '<rect x="-40" y="-16" width="80" height="30" rx="3"/><path d="M-28-16v30M-14-16v30M0-16v30M14-16v30M28-16v30M-34 14v6M-20 14v6M-6 14v6M8 14v6M22 14v6M34 14v6"/>',
  motherboards: '<rect x="-34" y="-34" width="68" height="68" rx="5"/><rect x="-22" y="-22" width="22" height="22" rx="3"/><path d="M6-20h22M6-10h22M6 0h16M-22 8h50M-22 18h34"/><circle cx="-27" cy="27" r="3"/>',
  storage: '<rect x="-36" y="-24" width="72" height="48" rx="5"/><circle cx="0" cy="0" r="15"/><circle cx="0" cy="0" r="3"/><path d="M22-16l8 8"/>',
  'power-supplies': '<rect x="-38" y="-26" width="76" height="52" rx="5"/><circle cx="-12" cy="0" r="16"/><path d="M-12-16v32M-28 0h32"/><rect x="16" y="-12" width="14" height="10" rx="2"/><rect x="16" y="4" width="14" height="10" rx="2"/>',
  cases: '<rect x="-26" y="-38" width="52" height="76" rx="5"/><path d="M-26-20h52"/><circle cx="0" cy="8" r="14"/><circle cx="0" cy="8" r="4"/><path d="M-16-30h10M-16-26h6"/>',
  cooling: '<circle cx="0" cy="0" r="30"/><path d="M0-30c10 8 10 20 0 30-10-10-10-22 0-30ZM30 0c-8 10-20 10-30 0 10-10 22-10 30 0ZM0 30c-10-8-10-20 0-30 10 10 10 22 0 30ZM-30 0c8-10 20-10 30 0-10 10-22 10-30 0Z"/>',
  keys: '<circle cx="-16" cy="0" r="14"/><circle cx="-16" cy="0" r="4"/><path d="M-2 0h36M26 0v12M14 0v9"/>',
  'credit-cards': '<rect x="-40" y="-26" width="80" height="52" rx="6"/><path d="M-40-10h80"/><rect x="-30" y="4" width="20" height="12" rx="2"/><path d="M8 12h22"/>',
  'discount-cards': '<rect x="-40" y="-26" width="80" height="52" rx="6"/><path d="M-18 14 18-14"/><circle cx="-16" cy="-12" r="7"/><circle cx="16" cy="12" r="7"/>',
  'gift-cards': '<rect x="-38" y="-20" width="76" height="44" rx="5"/><path d="M-38-6h76M0-20v44"/><path d="M0-20c-14-16-30-2-14 8M0-20c14-16 30-2 14 8"/>',
  software: '<rect x="-36" y="-28" width="72" height="48" rx="5"/><path d="M-36-14h72M-16 20v8M16 20v8M-26 28h52"/><circle cx="-28" cy="-21" r="2"/><circle cx="-20" cy="-21" r="2"/>',
};

const template = (label, caption, glyph) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480" role="img" aria-label="${caption} product image placeholder">
  <title>${caption} — product image placeholder</title>
  <style>
    .bg { fill: #12151d; }
    .grid { stroke: #ffffff; stroke-opacity: .05; }
    .frame { stroke: #ffffff; stroke-opacity: .12; fill: none; }
    .glyph { stroke: #7f8aa3; stroke-width: 3; fill: none; stroke-linecap: round; stroke-linejoin: round; }
    .label { fill: #9aa4ba; font: 600 15px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: .22em; }
    .caption { fill: #6b7488; font: 500 17px/1 ui-sans-serif, system-ui, sans-serif; letter-spacing: .01em; }
    @media (prefers-color-scheme: light) {
      .bg { fill: #eef0f4; }
      .grid { stroke: #0a0f1c; stroke-opacity: .05; }
      .frame { stroke: #0a0f1c; stroke-opacity: .12; }
      .glyph { stroke: #7a8397; }
      .label { fill: #6d7688; }
      .caption { fill: #8a92a3; }
    }
  </style>
  <rect class="bg" width="640" height="480"/>
  <g class="grid">
    ${Array.from({ length: 15 }, (_, i) => `<path d="M${(i + 1) * 40} 0v480"/>`).join('')}
    ${Array.from({ length: 11 }, (_, i) => `<path d="M0 ${(i + 1) * 40}h640"/>`).join('')}
  </g>
  <rect class="frame" x="24.5" y="24.5" width="591" height="431" rx="14"/>
  <g class="glyph" transform="translate(320 208)">${glyph}</g>
  <text class="label" x="320" y="308" text-anchor="middle">${label}</text>
  <text class="caption" x="320" y="340" text-anchor="middle">${caption}</text>
</svg>
`;

let written = 0;
for (const directory of targets) {
  mkdirSync(directory, { recursive: true });
  for (const category of CATEGORIES) {
    const glyph = GLYPHS[category.slug] ?? GLYPHS.cpu;
    writeFileSync(
      resolve(directory, `${category.slug}.svg`),
      template('PRODUCT IMAGE', category.name, glyph),
      'utf8',
    );
    written += 1;
  }
  writeFileSync(
    resolve(directory, 'generic.svg'),
    template('PRODUCT IMAGE', 'techPlus', GLYPHS.cpu),
    'utf8',
  );
  written += 1;
}

console.log(`Wrote ${written} placeholder SVGs into ${targets.length} public folders.`);
