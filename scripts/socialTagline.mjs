/**
 * scripts/socialTagline.mjs — writes the Bangla tagline onto the social images that
 * scripts/coverBanner.mjs paints, using a headless Edge or Chrome already on the machine.
 *
 * Imported by scripts/logo.mjs. This module only exports functions: importing it writes nothing.
 *
 * WHY a browser and not the hand-written rasteriser the rest of the mark uses: Bangla text needs a
 * shaper. Conjuncts (ক্ত, ন্দ), vowel signs drawn before their consonant (ি, ে) and signs that stack
 * under it (ু) come from the font's GSUB/GPOS tables, which is thousands of lines to do by hand. A
 * browser is not a dependency of the project: nothing is installed, and the script only looks for one
 * that is already there (SOCIAL_BROWSER, or the usual Edge / Chrome install paths).
 *
 * The fonts are the site's own (client/public/fonts): Noto Sans Bengali for Bangla, Inter for English,
 * so the images match the app.
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inflateSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';

// WHY Chrome first: on the owner's Windows machine headless Edge exits without writing a screenshot.
const BROWSER_PATHS = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/microsoft-edge',
];

/** The browser to draw with: SOCIAL_BROWSER if set, else the first install found, else null. */
export function findBrowser() {
  if (process.env.SOCIAL_BROWSER) return process.env.SOCIAL_BROWSER;
  return BROWSER_PATHS.find((p) => existsSync(p)) ?? null;
}

/** Width and height from a PNG's IHDR chunk. */
function pngSize(buf) {
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Decodes an 8-bit, non-interlaced RGB or RGBA PNG (what encodePng and Chrome write) to { width, height, bpp, data }. */
function decodePng(buf) {
  const { width, height } = pngSize(buf);
  const bpp = buf[25] === 6 ? 4 : 3;
  const idat = [];
  for (let p = 8; p < buf.length; ) {
    const len = buf.readUInt32BE(p);
    if (buf.toString('ascii', p + 4, p + 8) === 'IDAT') idat.push(buf.subarray(p + 8, p + 8 + len));
    p += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * bpp;
  const data = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x;
      const a = x >= bpp ? data[i - bpp] : 0;
      const b = y ? data[i - stride] : 0;
      const c = x >= bpp && y ? data[i - stride - bpp] : 0;
      let v = raw[y * (stride + 1) + 1 + x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      data[i] = v & 255;
    }
  }
  return { width, height, bpp, data };
}

/**
 * True when the screenshot's bottom row and right column match the image it was drawn on.
 * WHY: headless Chrome now and then lays the page out in a viewport shorter than --window-size and
 * leaves a white band along the bottom, while the PNG still has the right size. No text, icon or
 * sticker slot reaches the edges, so they must come out as painted.
 */
function edgesMatch(base, shot) {
  const a = decodePng(base);
  const b = decodePng(shot);
  const same = (x, y) => {
    for (let k = 0; k < 3; k++) {
      if (Math.abs(a.data[(y * a.width + x) * a.bpp + k] - b.data[(y * b.width + x) * b.bpp + k]) > 16) return false;
    }
    return true;
  };
  for (let x = 0; x < a.width; x++) if (!same(x, a.height - 1)) return false;
  for (let y = 0; y < a.height; y++) if (!same(a.width - 1, y)) return false;
  return true;
}

function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
}

/**
 * The Instagram story's drawn parts: a down chevron and the dashed pill that marks where the link
 * sticker goes, both in `accent`. The hint above them is an ordinary text line.
 */
function storyHtml(story, accent) {
  const left = `calc(50% - ${story.slotWidth / 2}px)`;
  return `
<div style="position:absolute;left:calc(50% - 18px);top:${story.arrowTop}px;width:26px;height:26px;border:solid ${accent};border-width:0 7px 7px 0;border-radius:3px;transform:rotate(45deg)"></div>
<div style="position:absolute;left:${left};top:${story.slotTop}px;width:${story.slotWidth}px;height:${story.slotHeight}px;box-sizing:border-box;border:5px dashed ${accent};border-radius:${story.slotHeight / 2}px"></div>`;
}

/** A 24×24 stroke icon ({ left, top, size, svg }) in `color`, the app's own stroke style. */
function iconHtml(icon, color) {
  return `<svg style="position:absolute;left:${icon.left}px;top:${icon.top}px;color:${color}" width="${icon.size}" height="${icon.size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icon.svg}</svg>`;
}

/**
 * Draws `lines` ({ lang, text, size, top, hint? }, from coverLayout) centred across `png` (bytes,
 * width × height), each in a line box `lineHeight` × size tall; returns the new PNG bytes. Bangla
 * lines use `fonts.bn`, English `fonts.en` (paths to the site's own WOFF2 files). Tagline lines take
 * `color`, the story hint `hintColor`. With `story` it also draws the sticker slot (storyHtml), with
 * `icon` ({ left, top, size, svg }) a stroke icon in `accent` (iconHtml).
 */
export function drawTagline({ browser, png, width, height, lines, lineHeight, fonts, color, hintColor, story, accent, icon }) {
  const dir = mkdtempSync(join(tmpdir(), 'explooro-tagline-'));
  try {
    const face = (lang) => `@font-face { font-family: 'Tagline-${lang}'; src: url(data:font/woff2;base64,${readFileSync(fonts[lang]).toString('base64')}) format('woff2'); font-weight: 100 900; font-display: block; }`;
    const langs = [...new Set(lines.map((l) => l.lang))];
    const paras = lines.map((l) => `<p lang="${l.lang}" style="top:${l.top}px;height:${lineHeight * l.size}px;font-size:${l.size}px;font-family:'Tagline-${l.lang}',sans-serif;color:${l.hint ? hintColor : color}">${escapeHtml(l.text)}</p>`).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
${langs.map(face).join('\n')}
html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
body { background: url(data:image/png;base64,${Buffer.from(png).toString('base64')}) no-repeat 0 0 / ${width}px ${height}px; }
p { position: absolute; left: 0; width: 100%; margin: 0; display: flex; align-items: center; justify-content: center;
  font-weight: 600; line-height: 1; white-space: nowrap; }
</style></head><body>${paras}${story ? storyHtml(story, accent) : ''}${icon ? iconHtml(icon, accent) : ''}</body></html>`;
    const page = join(dir, 'tagline.html');
    const shot = join(dir, 'shot.png');
    writeFileSync(page, html);
    for (let attempt = 1; ; attempt++) {
      rmSync(shot, { force: true });
      const out = screenshot(browser, dir, page, shot, width, height);
      if (edgesMatch(png, out)) return out;
      if (attempt === 3) throw new Error('socialTagline: the browser left a blank band on three tries');
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** One headless screenshot of `page` into `shot`; returns its bytes after checking it exists and its size. */
function screenshot(browser, dir, page, shot, width, height) {
  execFileSync(browser, [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--force-device-scale-factor=1',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${join(dir, 'profile')}`,
    // WHY: lets the embedded font finish loading before the screenshot is taken (with
    // font-display: block, text waits for it). At 3000 one run in about twenty came out different.
    '--virtual-time-budget=8000',
    `--window-size=${width},${height}`,
    `--screenshot=${shot}`,
    pathToFileURL(page).href,
  ], { stdio: 'ignore' });
  if (!existsSync(shot)) {
    throw new Error(`socialTagline: ${browser} wrote no screenshot; point SOCIAL_BROWSER at another Chrome or Edge`);
  }
  const out = readFileSync(shot);
  const size = pngSize(out);
  if (size.width !== width || size.height !== height) {
    throw new Error(`socialTagline: the browser gave ${size.width}×${size.height}, expected ${width}×${height}`);
  }
  return out;
}
