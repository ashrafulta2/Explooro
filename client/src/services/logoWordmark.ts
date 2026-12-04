/**
 * client/src/services/logoWordmark.ts — the "EXPLOORO" wordmark as an inline SVG, drawn from the
 * same stroke geometry the banners use (scripts/ogBanner.mjs `glyph`), so the top bar and the
 * social images show one letterform.
 *
 * WHY strokes and not a font (owner asked 2026-12-04 for "the banner font"): the banners never had
 * a font — their letters are centre lines painted with a round pen. Here the same centre lines
 * become SVG paths with `stroke-linecap: round`, drawn with the banners' own pen (WORDMARK_STROKE).
 * WHY not heavier: a bold pen (21) was tried the same day and the owner found it out of balance
 * beside the ring mark; the banner weight matches the rings' line and the social images.
 *
 * client/test/logoWordmark.test.js fails if these glyphs drift from ogBanner.mjs.
 */

type Segment = [number, number, number, number];
interface Arc { cx: number; cy: number; r: number; from: number; to: number }
export type GlyphPart = Segment | Arc;
export interface Glyph { width: number; parts: GlyphPart[] }

/** Cap height of the drawing box; the SVG scales, so only the ratios matter. */
export const WORDMARK_CAP = 80;
/** The banners' pen: a fifth of the cap height (ogBanner.mjs STROKE). */
export const WORDMARK_STROKE = 16;
/** Space between letters, as in the OG banner (9 at a cap of 80). */
export const WORDMARK_TRACKING = 9;

/** One capital of "EXPLOORO", in a box `width` × cap with y growing downward. Mirrors ogBanner.mjs. */
export function wordmarkGlyph(letter: string, cap: number, stroke: number): Glyph {
  const h = stroke / 2;
  const w = (share: number) => Math.round(cap * share);
  const base = cap - h;
  const mid = cap / 2;
  const bowl = (width: number) => {
    const bottom = cap * 0.56;
    const r = (bottom - h) / 2;
    const cx = width - h - r;
    const parts: GlyphPart[] = [
      [h, h, cx, h],
      [h, bottom, cx, bottom],
      { cx, cy: h + r, r, from: -Math.PI / 2, to: Math.PI / 2 },
    ];
    return { cx, bottom, parts };
  };
  switch (letter) {
    case 'E':
      return { width: w(0.7), parts: [[h, h, h, base], [h, h, w(0.7) - h, h], [h, mid, w(0.64) - h, mid], [h, base, w(0.7) - h, base]] };
    case 'X':
      return { width: w(0.86), parts: [[h, h, w(0.86) - h, base], [h, base, w(0.86) - h, h]] };
    case 'P': {
      const b = bowl(w(0.74));
      return { width: w(0.74), parts: [[h, h, h, base], ...b.parts] };
    }
    case 'L':
      return { width: w(0.62), parts: [[h, h, h, base], [h, base, w(0.62) - h, base]] };
    case 'O':
      return { width: cap, parts: [{ cx: cap / 2, cy: mid, r: cap / 2 - h, from: -Math.PI, to: Math.PI }] };
    case 'R': {
      const b = bowl(w(0.74));
      const legFrom = h + (b.cx - h) * 0.55;
      return { width: w(0.77), parts: [[h, h, h, base], ...b.parts, [legFrom, b.bottom, w(0.77) - h, base]] };
    }
    default:
      throw new Error(`logoWordmark: no glyph for "${letter}"`);
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100;

function partPath(part: GlyphPart, dx: number): string {
  if (Array.isArray(part)) {
    const [x1, y1, x2, y2] = part;
    return `M${r2(x1 + dx)} ${r2(y1)}L${r2(x2 + dx)} ${r2(y2)}`;
  }
  const { cx, cy, r, from, to } = part;
  const sweep = to - from;
  // A full circle cannot be one SVG arc (start = end): draw it as two halves.
  if (sweep >= 2 * Math.PI - 1e-9) {
    return `M${r2(cx + dx - r)} ${r2(cy)}a${r2(r)} ${r2(r)} 0 1 1 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 1 ${r2(-2 * r)} 0`;
  }
  const sx = cx + dx + r * Math.cos(from);
  const sy = cy + r * Math.sin(from);
  const ex = cx + dx + r * Math.cos(to);
  const ey = cy + r * Math.sin(to);
  return `M${r2(sx)} ${r2(sy)}A${r2(r)} ${r2(r)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${r2(ex)} ${r2(ey)}`;
}

/**
 * The wordmark SVG. Plain letters take `currentColor` (so the top bar's text colour and hover
 * apply); the "OO" take the two ring colours of the mark, with the same fallbacks as
 * typography.css `.brand-text__accent`. Decorative: the caller labels it.
 */
export function buildWordmarkSvg({ stroke = WORDMARK_STROKE, tracking = WORDMARK_TRACKING, className = 'brand-wordmark__svg' } = {}): string {
  const cap = WORDMARK_CAP;
  const text = 'EXPLOORO';
  let x = 0;
  const ink: string[] = [];
  const rings: string[] = ['', ''];
  [...text].forEach((letter, i) => {
    const g = wordmarkGlyph(letter, cap, stroke);
    const d = g.parts.map((p) => partPath(p, x)).join('');
    if (i === 4) rings[0] = d;
    else if (i === 5) rings[1] = d;
    else ink.push(d);
    x += g.width + tracking;
  });
  const width = x - tracking;
  return (
    `<svg class="${className}" viewBox="0 0 ${width} ${cap}" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">` +
    `<path stroke="currentColor" d="${ink.join('')}"/>` +
    `<path stroke="var(--logo-star, var(--logo-ring-1, var(--brand)))" d="${rings[0]}"/>` +
    `<path stroke="var(--logo-ring-2, var(--brand))" d="${rings[1]}"/>` +
    `</svg>`
  );
}
