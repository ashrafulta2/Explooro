/**
 * scripts/ogBanner.mjs — paints the 1200×630 link-preview image (`client/public/og-banner.png`) with
 * no dependencies.
 *
 * Imported by scripts/logo.mjs (which writes the file) and by client/test/publicImages.test.js. This
 * module only exports functions and constants: importing it writes nothing.
 *
 * What it draws: the linked-rings mark above the wordmark "EXPLOORO", its "OO" in the two ring
 * colours exactly as the top bar does it (formatExplooroBrandText in components/ui/icons.ts), on the
 * theme's dark ink, plus four faint copies of the mark for texture.
 *
 * WHY the letters are drawn from strokes and not from a font: the shipped fonts are WOFF2, whose
 * glyph table is stored in a transformed form that needs a few hundred lines of decoding before a
 * single outline can be read, and sharp (which could rasterise text) is permitted only inside
 * server/src/services/media.service.ts (docs/dependency-ledger.md). The wordmark is six distinct
 * capitals of a geometric face (Poppins 700: circles and straight stems), so it is drawn here as
 * geometry: every stroke is a signed distance, which also gives exact anti-aliasing for
 * free. There is no tagline for the same
 * reason; a sentence (in Bangla above all) needs a real font.
 *
 * WHY the composition is centred and narrow: WhatsApp and Messenger crop the preview to a centred
 * square in their small layouts, so the mark and the whole wordmark sit inside the middle 630 px.
 */

import { renderLogoRgba, parseHexColor } from './logoPng.mjs';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

/** The linked-rings mark, centred horizontally. */
const MARK_SIZE = 240;
const MARK_TOP = 123;
/**
 * The wordmark's cap height (its top at WORD_TOP), the stroke weight its letters are drawn with
 * (Poppins 700 is about a fifth of the cap height) and the space between letters.
 */
const CAP = 80;
const STROKE = 16;
const WORD_TOP = 420;
const TRACKING = 9;
/** Faint copies of the mark in the empty wings of the canvas: [centre x, centre y, size]. */
const DECOR = [
  [150, 140, 70],
  [215, 500, 44],
  [1010, 120, 40],
  [1060, 470, 90],
];
const DECOR_OPACITY = 0.14;

/**
 * The glyphs of the wordmark, in a box of `width` × CAP with y growing downward. Each part is a
 * stroke centre line: a segment [x1, y1, x2, y2] or an arc { cx, cy, r, from, to } in radians
 * (0 points right, π/2 down). Centre lines sit STROKE/2 inside the box, so the painted letter
 * fills it exactly. `probe` is a point on a centre line, where a test can read the letter's colour.
 */
function glyph(letter, CAP, STROKE) {
  const h = STROKE / 2;
  // Letter widths as a share of the cap height, so CAP alone resizes the wordmark.
  const w = (share) => Math.round(CAP * share);
  const base = CAP - h;
  const mid = CAP / 2;
  // P and R share the bowl: a D shape from the cap line down to just past the middle.
  const bowl = (width) => {
    const bottom = CAP * 0.56;
    const r = (bottom - h) / 2;
    const cx = width - h - r;
    return {
      cx,
      bottom,
      parts: [
        [h, h, cx, h],
        [h, bottom, cx, bottom],
        { cx, cy: h + r, r, from: -Math.PI / 2, to: Math.PI / 2 },
      ],
    };
  };
  const stem = [h, mid];
  switch (letter) {
    case 'E':
      return { width: w(0.7), probe: stem, parts: [[h, h, h, base], [h, h, w(0.7) - h, h], [h, mid, w(0.64) - h, mid], [h, base, w(0.7) - h, base]] };
    case 'X':
      return { width: w(0.86), probe: [w(0.86) / 2, mid], parts: [[h, h, w(0.86) - h, base], [h, base, w(0.86) - h, h]] };
    case 'P': {
      const b = bowl(w(0.74));
      return { width: w(0.74), probe: stem, parts: [[h, h, h, base], ...b.parts] };
    }
    case 'L':
      return { width: w(0.62), probe: stem, parts: [[h, h, h, base], [h, base, w(0.62) - h, base]] };
    case 'O':
      return { width: CAP, probe: stem, parts: [{ cx: CAP / 2, cy: mid, r: CAP / 2 - h, from: -Math.PI, to: Math.PI }] };
    case 'R': {
      const b = bowl(w(0.74));
      const legFrom = h + (b.cx - h) * 0.55;
      return { width: w(0.77), probe: stem, parts: [[h, h, h, base], ...b.parts, [legFrom, b.bottom, w(0.77) - h, base]] };
    }
    default:
      throw new Error(`ogBanner: no glyph for "${letter}"`);
  }
}

function segmentDistance(px, py, [x1, y1, x2, y2]) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function arcDistance(px, py, { cx, cy, r, from, to }) {
  const a = Math.atan2(py - cy, px - cx);
  if (a >= from && a <= to) return Math.abs(Math.hypot(px - cx, py - cy) - r);
  return Math.min(
    Math.hypot(px - (cx + r * Math.cos(from)), py - (cy + r * Math.sin(from))),
    Math.hypot(px - (cx + r * Math.cos(to)), py - (cy + r * Math.sin(to))),
  );
}

/** The wordmark's painted width at a cap height and tracking, so a layout can place it before drawing. */
export function wordmarkWidth({ cap = CAP, stroke = STROKE, tracking = TRACKING } = {}, text = 'EXPLOORO') {
  return [...text].reduce((sum, letter) => sum + glyph(letter, cap, stroke).width, 0) + tracking * (text.length - 1);
}

/**
 * Lays out "EXPLOORO": [{ x, width, parts, probe, ring }]. `ring` is 1 or 2 for the two letters of
 * the "OO", which take the ring colours, and 0 for the rest. With no `left` it is centred on the
 * OG canvas.
 */
export function layoutWordmark(text = 'EXPLOORO', { cap = CAP, stroke = STROKE, tracking = TRACKING, left } = {}) {
  const glyphs = [...text].map((letter, i) => ({ ...glyph(letter, cap, stroke), ring: i === 4 ? 1 : i === 5 ? 2 : 0 }));
  let x = left ?? Math.round((OG_WIDTH - wordmarkWidth({ cap, stroke, tracking }, text)) / 2);
  return glyphs.map((g) => {
    const placed = { ...g, x };
    x += g.width + tracking;
    return placed;
  });
}

/** Source-over of a straight-alpha colour onto a straight-alpha RGBA canvas. */
function blend(out, i, rgb, alpha) {
  if (alpha <= 0) return;
  const da = out[i + 3] / 255;
  if (da === 1) {
    // An opaque canvas (every banner): the plain mix, kept as it was so those files do not move.
    for (let c = 0; c < 3; c++) out[i + c] = Math.round(out[i + c] + (rgb[c] - out[i + c]) * alpha);
    return;
  }
  // A transparent canvas (the logo files): full source-over, alpha included.
  const oa = alpha + da * (1 - alpha);
  for (let c = 0; c < 3; c++) out[i + c] = Math.round((rgb[c] * alpha + out[i + c] * da * (1 - alpha)) / oa);
  out[i + 3] = Math.round(oa * 255);
}

function stampMark(out, width, height, { left, top, size, ring1, ring2, opacity }) {
  const mark = renderLogoRgba({ size, ring1, ring2 });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cx = left + x;
      const cy = top + y;
      if (cx < 0 || cy < 0 || cx >= width || cy >= height) continue;
      const m = (y * size + x) * 4;
      blend(out, (cy * width + cx) * 4, [mark[m], mark[m + 1], mark[m + 2]], (mark[m + 3] / 255) * opacity);
    }
  }
}

/**
 * Paints a brand banner of any size into opaque RGBA bytes, width × height: the faint decor marks,
 * the mark at `mark` ({ left, top, size }) and the wordmark at `word` ({ left, top, cap, stroke,
 * tracking }). The OG banner and the social covers (scripts/coverBanner.mjs) are both this.
 *
 * - `bg`: the canvas, the theme's darkest working neutral.
 * - `ring1`, `ring2`: the mark's two rings, the colours the top bar paints them with.
 *   The wordmark's "OO" takes the same two colours.
 * - `text`: the rest of the wordmark.
 */
export function renderBannerRgba({ width, height, mark, word, decor = [], bg, text, ring1, ring2 }) {
  const textRgb = parseHexColor(text);
  const ringRgb = [textRgb, parseHexColor(ring1), parseHexColor(ring2)];
  // No `bg` leaves the canvas transparent (the logo files).
  const out = new Uint8Array(width * height * 4);
  if (bg) {
    const bgRgb = parseHexColor(bg);
    for (let i = 0; i < out.length; i += 4) {
      out[i] = bgRgb[0];
      out[i + 1] = bgRgb[1];
      out[i + 2] = bgRgb[2];
      out[i + 3] = 255;
    }
  }

  for (const [cx, cy, size] of decor) {
    stampMark(out, width, height, { left: Math.round(cx - size / 2), top: Math.round(cy - size / 2), size, ring1, ring2, opacity: DECOR_OPACITY });
  }
  // No `mark` paints the background and decor alone (an icon is drawn over it later).
  if (mark) stampMark(out, width, height, { ...mark, ring1, ring2, opacity: 1 });

  // A profile picture is the mark alone.
  if (!word) return out;
  const half = word.stroke / 2;
  for (const g of layoutWordmark('EXPLOORO', word)) {
    const rgb = ringRgb[g.ring];
    for (let y = word.top - 1; y <= word.top + word.cap + 1; y++) {
      for (let x = g.x - 1; x <= g.x + g.width + 1; x++) {
        // Distance from the pixel centre to the letter's edge; < 0 is inside.
        const px = x + 0.5 - g.x;
        const py = y + 0.5 - word.top;
        let d = Infinity;
        for (const part of g.parts) {
          d = Math.min(d, Array.isArray(part) ? segmentDistance(px, py, part) : arcDistance(px, py, part));
        }
        if (x < 0 || y < 0 || x >= width || y >= height) continue;
        blend(out, (y * width + x) * 4, rgb, Math.max(0, Math.min(1, half - d + 0.5)));
      }
    }
  }
  return out;
}

/** Paints the 1200×630 link-preview banner: the mark above the wordmark, both centred. */
export function renderOgBannerRgba(colors) {
  return renderBannerRgba({
    ...colors,
    width: OG_WIDTH,
    height: OG_HEIGHT,
    decor: DECOR,
    mark: { left: Math.round((OG_WIDTH - MARK_SIZE) / 2), top: MARK_TOP, size: MARK_SIZE },
    word: { left: Math.round((OG_WIDTH - wordmarkWidth()) / 2), top: WORD_TOP, cap: CAP, stroke: STROKE, tracking: TRACKING },
  });
}

/** Where the wordmark and the mark sit, for the test to sample. */
export const OG_LAYOUT = { MARK_SIZE, MARK_TOP, CAP, STROKE, WORD_TOP };
