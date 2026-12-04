/**
 * scripts/logo.mjs — bakes the Explooro linked-rings mark to static SVG files.
 *
 * Run: node scripts/logo.mjs --write
 *
 * WHY this exists: favicons and PWA icons load as standalone documents with no access to the host
 * page's CSS custom properties, so they can't stay theme-reactive the way the live in-app mark
 * (services/logoMark.ts, painted with var(--brand-900) etc.) does. Every colour here is instead
 * DERIVED from the same Master Colour engine (client/src/services/colorRamp.ts) that generates
 * themes.css — never hand-picked — so a shipped-default rebrand only means re-running this script.
 *
 * Writes:
 *   client/public/favicon.svg                        — default theme (DEFAULT_MASTER_PRESET)
 *   client/public/icons/icon-192.svg                  — default theme
 *   client/public/icons/icon-512.svg                  — default theme
 *   client/public/icons/icon-maskable-512.svg         — default theme, safe-zone scaled
 *   client/public/icons/icon-192.png, icon-512.png    — PNG copies for the manifest (Android install)
 *   client/public/icons/icon-maskable-512.png         — PNG copy of the maskable icon
 *   client/public/icons/apple-touch-icon.png          — 180×180 full-bleed square for iOS, which
 *                                                        ignores SVG and rounds the corners itself
 *   client/public/og-banner.png                       — 1200×630 link preview (Facebook, WhatsApp, X), the
 *                                                        mark and wordmark painted by scripts/ogBanner.mjs
 *   brand/                                            — the brand kit: logos (PNG + SVG) and each social
 *                                                        platform's profile, cover, post and story images,
 *                                                        dark and light, with a README index
 *                                                        (scripts/socialKit.mjs; the Bangla tagline is drawn
 *                                                        by a headless Chrome/Edge, scripts/socialTagline.mjs)
 *   client/public/manifest.json                      — theme_color (#ffffff) and background_color (--surface-0)
 *   client/index.html, client/public/offline.html     — theme-color meta, pre-CSS body and offline page colours
 *                                                        (scripts/pwaColors.mjs); only the hex values change
 *   client/public/icons/brand/{preset-key}.svg        — one per Master Colour preset, prepared for
 *                                                        any context that needs a themed mark outside
 *                                                        the running app (share images, docs, a future
 *                                                        per-store manifest swap)
 *
 * Zero dependencies, by the Dependency Policy in docs/prompt.md. The brand kit's images with text alone
 * need a Chrome or Edge already on the machine; without one they are skipped and the committed copies stay.
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { generatePalette } from '../client/src/services/colorRamp.ts';
import { MASTER_PRESETS, DEFAULT_MASTER_PRESET } from '../client/src/config/master-themes.ts';
import { buildLogoMarkSvg, buildLogoMaskableSvg, logoColorsFromPalette, logoDarkRingsFromPalette } from '../client/src/services/logoMark.ts';
import { renderLogoPng, encodePng } from './logoPng.mjs';
import { renderOgBannerRgba, OG_WIDTH, OG_HEIGHT } from './ogBanner.mjs';
import { findBrowser } from './socialTagline.mjs';
import { writeSocialKit } from './socialKit.mjs';
import { syncPwaColors } from './pwaColors.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC_DIR = join(ROOT, 'client', 'public');
const ICONS_DIR = join(PUBLIC_DIR, 'icons');
const BRAND_DIR = join(ICONS_DIR, 'brand');

/** { ring1, ring2, bg } for a preset key: the same colours the live mark and favicon get (services/logoTheme.ts). */
function colorsFor(presetKey) {
  return logoColorsFromPalette(generatePalette(MASTER_PRESETS[presetKey].master));
}

const args = new Set(process.argv.slice(2));

if (!args.has('--write')) {
  console.log('Usage: node scripts/logo.mjs --write');
  process.exit(1);
}

mkdirSync(ICONS_DIR, { recursive: true });
mkdirSync(BRAND_DIR, { recursive: true });

const defaultColors = colorsFor(DEFAULT_MASTER_PRESET);

writeFileSync(join(PUBLIC_DIR, 'favicon.svg'), buildLogoMarkSvg({ size: 32, ...defaultColors }) + '\n');
writeFileSync(join(ICONS_DIR, 'icon-192.svg'), buildLogoMarkSvg({ size: 192, ...defaultColors }) + '\n');
writeFileSync(join(ICONS_DIR, 'icon-512.svg'), buildLogoMarkSvg({ size: 512, ...defaultColors }) + '\n');
writeFileSync(join(ICONS_DIR, 'icon-maskable-512.svg'), buildLogoMaskableSvg({ size: 512, ...defaultColors }) + '\n');

console.log(`wrote favicon.svg, icons/icon-192.svg, icons/icon-512.svg, icons/icon-maskable-512.svg (${DEFAULT_MASTER_PRESET})`);

writeFileSync(join(ICONS_DIR, 'icon-192.png'), renderLogoPng({ size: 192, ...defaultColors }));
writeFileSync(join(ICONS_DIR, 'icon-512.png'), renderLogoPng({ size: 512, ...defaultColors }));
writeFileSync(join(ICONS_DIR, 'icon-maskable-512.png'), renderLogoPng({ size: 512, maskable: true, ...defaultColors }));
writeFileSync(join(ICONS_DIR, 'apple-touch-icon.png'), renderLogoPng({ size: 180, maskable: true, ...defaultColors }));

console.log('wrote icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png, icons/apple-touch-icon.png');

// The banner is a dark canvas, so its rings and the wordmark's "oo" take the pair the top bar uses
// in dark mode; the rest of the wordmark is the lightest neutral. All follow a re-seed like the icons.
const defaultPalette = generatePalette(MASTER_PRESETS[DEFAULT_MASTER_PRESET].master);
const darkRings = logoDarkRingsFromPalette(defaultPalette);
const bannerColors = {
  bg: defaultPalette.neutral[900],
  ring1: darkRings.ring1,
  ring2: darkRings.ring2,
  text: defaultPalette.neutral[0],
};
writeFileSync(join(PUBLIC_DIR, 'og-banner.png'), encodePng(OG_WIDTH, OG_HEIGHT, renderOgBannerRgba(bannerColors)));

console.log(`wrote og-banner.png (${OG_WIDTH}×${OG_HEIGHT})`);

// The brand kit (brand/): logos and every social platform's images, dark and light. The dark look
// is the OG banner's; the light one is painted like the app's light top bar (the lightest neutral
// with the light-mode ring pair). Images with the Bangla tagline need a browser to shape it
// (scripts/socialTagline.mjs); without one they are skipped and the committed copies stay.
const browser = findBrowser();
const lightColors = colorsFor(DEFAULT_MASTER_PRESET);
const kit = writeSocialKit({
  outDir: join(ROOT, 'brand'),
  browser,
  fonts: {
    bn: join(PUBLIC_DIR, 'fonts', 'noto-sans-bengali-variable.woff2'),
    en: join(PUBLIC_DIR, 'fonts', 'inter-latin-variable.woff2'),
  },
  looks: {
    dark: { colors: bannerColors, tagline: defaultPalette.neutral[300] },
    light: {
      colors: { bg: lightColors.bg, ring1: lightColors.ring1, ring2: lightColors.ring2, text: defaultPalette.neutral[900] },
      tagline: defaultPalette.neutral[600],
    },
  },
});

console.log(`wrote brand/ kit: ${kit.written} files`);
if (kit.skipped) console.warn(`skipped ${kit.skipped} brand/ images with text: no Chrome or Edge found (set SOCIAL_BROWSER to its path)`);

// The literal colours a browser needs before any CSS loads: manifest splash and toolbar, the
// theme-color meta, index.html's pre-CSS body and the offline page.
const recoloured = syncPwaColors(defaultPalette, join(ROOT, 'client'));

console.log(recoloured.length ? `recoloured ${recoloured.join(', ')}` : 'pwa colours already current (manifest.json, index.html, offline.html)');

for (const key of Object.keys(MASTER_PRESETS)) {
  const colors = colorsFor(key);
  writeFileSync(join(BRAND_DIR, `${key}.svg`), buildLogoMarkSvg({ size: 128, ...colors }) + '\n');
}

console.log(`wrote icons/brand/{${Object.keys(MASTER_PRESETS).join(',')}}.svg`);
