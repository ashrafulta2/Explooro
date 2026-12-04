/**
 * scripts/coverBanner.mjs — the layouts of the brand kit's images (covers, channel art, posts,
 * stories, profile pictures, logo lockups) and the dependency-free painter for them.
 *
 * Imported by scripts/socialKit.mjs, which decides which platform gets which image and writes them.
 * This module only exports functions and constants: importing it writes nothing.
 *
 * What it draws: the same mark and wordmark as the OG banner (scripts/ogBanner.mjs), with faint
 * copies of the mark for texture, and room for the Bangla TAGLINE below them. This module paints
 * everything but the tagline; scripts/socialTagline.mjs writes that on top, because Bangla needs a
 * real font and text shaper (conjuncts, vowel signs that move), which only a browser has here.
 *
 * A design is a plain object: canvas `width` × `height` and a `layout`:
 * - `row`: the mark beside the wordmark (wide canvases);
 * - `stack`: the mark above the wordmark (square and tall canvases);
 * - `mark`: the mark alone (profile pictures, which every platform crops to a circle);
 * - `icon`: one stroke icon alone (Instagram highlight covers), drawn by the browser step.
 * plus the wordmark's `cap`, `stroke` and `tracking`, the mark's box `markSize`, the `gap` between
 * rings and wordmark, `tagSize` / `tagGap` for the tagline (0 for none), an optional `lift` (px the
 * group sits above the middle) and `decor` marks as [centre x, centre y, size].
 *
 * WHY each hand-placed canvas and safe area (DESIGNS):
 * - Facebook shows a cover at 820×312 on desktop and crops it to the middle 640×360 on phones, so the
 *   file is 820×360 at twice the pixels (1640×720) and the lockup sits inside the middle 1280×624.
 * - X shows a header at 1500×500, crops about 60 px off the top and bottom on some screens, and puts
 *   the profile picture over the bottom-left corner: no decor mark goes in that corner.
 * - YouTube channel art is 2560×1440, but phones show only the middle 1546×423, so the lockup fits
 *   inside that band.
 * - LinkedIn's company page cover is 1128×191 (drawn at twice that); the profile picture covers its
 *   bottom-left, like X.
 * - The vertical image (TikTok, Reels, Shorts, stories) has the app's buttons and caption over its
 *   bottom fifth and right edge, so the lockup sits a little above the middle.
 * Every other canvas is sized by autoDesign, which keeps the group in the middle ~60 %.
 */

import { renderBannerRgba, wordmarkWidth } from './ogBanner.mjs';

/** The mark's rings fill x 4.5–95.5 and y 19.5–80.5 of its 0..100 box (services/logoMark.ts). */
const RING_INSET_X = 0.045;
const RING_SPAN_X = 0.91;
const RING_INSET_Y = 0.195;
const RING_SPAN_Y = 0.61;

/** The designs placed by hand; the numbers are tuned against each platform's crop (header comment). */
export const DESIGNS = {
  facebookCover: {
    width: 1640, height: 720, layout: 'row',
    cap: 104, stroke: 21, tracking: 12, markSize: 256, gap: 52,
    tagSize: 44, tagGap: 34,
    decor: [[170, 150, 96], [260, 590, 56], [1470, 140, 52], [1500, 560, 110]],
  },
  xHeader: {
    width: 1500, height: 500, layout: 'row',
    cap: 88, stroke: 18, tracking: 10, markSize: 216, gap: 44,
    tagSize: 38, tagGap: 28,
    decor: [[140, 110, 72], [1360, 100, 44], [1380, 390, 96]],
  },
  youtubeBanner: {
    width: 2560, height: 1440, layout: 'row',
    cap: 112, stroke: 22, tracking: 13, markSize: 280, gap: 56,
    tagSize: 48, tagGap: 36,
    decor: [[420, 330, 150], [560, 1130, 90], [2120, 300, 80], [2160, 1100, 170]],
  },
  thumbnail: {
    width: 1280, height: 720, layout: 'stack',
    cap: 92, stroke: 18, tracking: 10, markSize: 280, gap: 56,
    tagSize: 40, tagGap: 34,
    decor: [[160, 150, 80], [230, 580, 50], [1100, 130, 46], [1130, 540, 104]],
  },
  linkedinCompanyCover: {
    width: 2256, height: 382, layout: 'row',
    cap: 72, stroke: 15, tracking: 8, markSize: 176, gap: 36,
    tagSize: 32, tagGap: 20,
    decor: [[260, 90, 64], [1980, 100, 48], [2080, 280, 80]],
  },
  linkPost: {
    width: 1200, height: 627, layout: 'row',
    cap: 76, stroke: 16, tracking: 9, markSize: 190, gap: 40,
    tagSize: 34, tagGap: 26,
    decor: [[130, 120, 66], [190, 510, 42], [1060, 110, 40], [1080, 480, 86]],
  },
  square: {
    width: 1080, height: 1080, layout: 'stack',
    cap: 100, stroke: 20, tracking: 11, markSize: 340, gap: 70,
    tagSize: 46, tagGap: 44,
    decor: [[150, 160, 90], [200, 900, 56], [920, 150, 50], [920, 880, 120]],
  },
  portrait: {
    width: 1080, height: 1350, layout: 'stack',
    cap: 100, stroke: 20, tracking: 11, markSize: 360, gap: 74,
    tagSize: 48, tagGap: 50,
    decor: [[150, 190, 96], [200, 1130, 60], [920, 170, 52], [910, 1100, 130]],
  },
  // WHY its own design (owner, 2026-12-04): Instagram has no swipe-up, only the link sticker, so the
  // story leaves a marked slot for that sticker under a "tap the link below" hint. Instagram covers
  // about the top 250 px (progress bar, profile) and the bottom 340 px (reply bar): the lockup,
  // hint and slot all sit between them.
  instagramStory: {
    width: 1080, height: 1920, layout: 'stack', lift: 300,
    cap: 96, stroke: 20, tracking: 11, markSize: 360, gap: 70,
    tagSize: 46, tagGap: 46,
    story: { hintTop: 1030, hintSize: 44, arrowTop: 1112, slotTop: 1180, slotWidth: 640, slotHeight: 150 },
    decor: [[150, 330, 90], [930, 300, 50], [160, 1500, 70], [920, 1480, 110]],
  },
  vertical: {
    width: 1080, height: 1920, layout: 'stack', lift: 220,
    cap: 92, stroke: 19, tracking: 10, markSize: 380, gap: 76,
    tagSize: 46, tagGap: 48,
    decor: [[160, 240, 110], [190, 1180, 64], [900, 210, 56], [820, 1120, 120]],
  },
};

/**
 * A design for any canvas: the group takes at most `fillW` of the width and `fillH` of the height,
 * with every proportion taken from the hand-placed designs above. Decor goes in the four corners.
 */
export function autoDesign(width, height, layout, { fillW, fillH, lift = 0 } = {}) {
  const row = layout === 'row';
  // Group size in cap heights: wordmark ≈ 7.5, ring box 2.5 (row) or 3.6 (stack), tagline below.
  const capW = row ? 10.3 : 7.55;
  const capH = row ? 2.55 : 4.95;
  const cap = Math.floor(Math.min(((fillW ?? (row ? 0.62 : 0.66)) * width) / capW, ((fillH ?? (row ? 0.5 : 0.55)) * height) / capH));
  const s = Math.min(width, height);
  return {
    width, height, layout, lift,
    cap,
    stroke: Math.round(0.2 * cap),
    tracking: Math.round(0.115 * cap),
    markSize: Math.round((row ? 2.5 : 3.6) * cap),
    gap: Math.round((row ? 0.5 : 0.72) * cap),
    tagSize: Math.round((row ? 0.44 : 0.47) * cap),
    tagGap: Math.round((row ? 0.34 : 0.46) * cap),
    decor: [
      [0.1 * width, 0.2 * height, 0.09 * s],
      [0.17 * width, 0.8 * height, 0.055 * s],
      [0.9 * width, 0.17 * height, 0.05 * s],
      [0.88 * width, 0.78 * height, 0.11 * s],
    ].map((d) => d.map(Math.round)),
  };
}

/**
 * A profile picture: the mark alone, centred. WHY 66 %: every platform crops it to a circle, and
 * the rings' widest points lie on the horizontal axis, so 91 % of 66 % stays well inside it.
 */
export function profileDesign(size) {
  return { width: size, height: size, layout: 'mark', markSize: Math.round(0.66 * size), decor: [] };
}

/**
 * An Instagram highlight cover: 1080×1920, one centred picture. WHY centred and this size:
 * Instagram crops a highlight cover to a circle across the middle of the image's width, so only the
 * central 1080×1080 shows, at about 64 px on a phone: a single bold shape, no text, no decor.
 * `icon` is the inner SVG of a 24×24 stroke icon (layout `icon`); without it the cover is the mark.
 */
export function highlightDesign(icon) {
  if (!icon) return { width: 1080, height: 1920, layout: 'mark', markSize: 640, decor: [] };
  return { width: 1080, height: 1920, layout: 'icon', icon, iconSize: 460, decor: [] };
}

/**
 * A logo lockup on a canvas cut tight around it (a `pad` of a quarter cap height): `row` for the
 * horizontal logo, `stack` for the stacked one. No tagline, no decor; painted on transparency.
 */
export function lockupDesign(layout, cap) {
  const row = layout === 'row';
  const word = { cap, stroke: Math.round(0.2 * cap), tracking: Math.round(0.115 * cap) };
  const markSize = Math.round((row ? 2.5 : 3.6) * cap);
  const gap = Math.round((row ? 0.5 : 0.72) * cap);
  const pad = Math.round(0.25 * cap);
  const wordW = wordmarkWidth(word);
  const width = row ? RING_SPAN_X * markSize + gap + wordW : Math.max(wordW, RING_SPAN_X * markSize);
  const height = row ? Math.max(RING_SPAN_Y * markSize, cap) : RING_SPAN_Y * markSize + gap + cap;
  return {
    width: Math.ceil(width + 2 * pad), height: Math.ceil(height + 2 * pad), layout,
    ...word, markSize, gap, tagSize: 0, tagGap: 0, decor: [],
  };
}

/**
 * The line under the lockup, in both languages. The Bangla was chosen by the owner on 2026-12-04;
 * the English is its plain translation. WHY no "#১" claim: an advertised superlative has to be provable.
 */
export const TAGLINES = { bn: 'কিনুন, শেয়ার করুন, আয় করুন', en: 'Shop, share, earn' };

/** The Instagram story's hint above the link sticker slot. */
export const STORY_HINTS = { bn: 'নিচের লিংকে চাপুন', en: 'Tap the link below' };

/**
 * The text versions of every image with words on it (owner, 2026-12-04: "use whichever fits"):
 * each is its lines top to bottom, [language, size as a share of the design's]. In `bn-en` the
 * English sits under the Bangla, smaller, as the second language.
 */
export const VARIANTS = {
  bn: [['bn', 1]],
  en: [['en', 1]],
  'bn-en': [['bn', 1], ['en', 0.8]],
};

/** A line box, as a share of its font size: room for the matra above and ু/ূ below. */
export const TAGLINE_LINE = 1.4;

/** The space between the two lines of a bilingual block, as a share of the first line's size. */
const LINE_GAP = 0.12;

/** A block of lines in a variant: [{ lang, text, size, offset }] (offset from the block's top) and its height. */
function textBlock(texts, variant, size) {
  let y = 0;
  const lines = VARIANTS[variant].map(([lang, share], i) => {
    if (i) y += Math.round(LINE_GAP * size);
    const s = Math.round(share * size);
    const line = { lang, text: texts[lang], size: s, offset: y };
    y += TAGLINE_LINE * s;
    return line;
  });
  return { lines, height: y };
}

/**
 * Where the mark, the wordmark and the tagline go on a design in a text `variant`, centred as one
 * group. `lines` is every text line to draw ({ lang, text, size, top }, each a line box
 * TAGLINE_LINE × size tall, centred across the canvas): the tagline, and on the Instagram story the
 * hint, whose block keeps its bottom just above the arrow. `word` is null for the mark alone.
 */
export function coverLayout(c, variant = 'bn') {
  let middle = c.height / 2 - (c.lift ?? 0);
  if (c.layout === 'icon') {
    return { mark: null, word: null, lines: [], icon: { left: Math.round((c.width - c.iconSize) / 2), top: Math.round(middle - c.iconSize / 2), size: c.iconSize } };
  }
  if (c.layout === 'mark') {
    return { mark: { left: Math.round((c.width - c.markSize) / 2), top: Math.round(middle - c.markSize / 2), size: c.markSize }, word: null, lines: [] };
  }
  const word = { cap: c.cap, stroke: c.stroke, tracking: c.tracking };
  const wordW = wordmarkWidth(word);
  const tag = c.tagSize ? textBlock(TAGLINES, variant, c.tagSize) : null;
  const tagH = tag ? tag.height + c.tagGap : 0;
  const hint = c.story ? textBlock(STORY_HINTS, variant, c.story.hintSize) : null;
  if (hint) {
    // WHY: the story's hint grows upward toward the tagline, and a longer tagline grows down toward
    // it. The group moves up by both, so a two-language story keeps the one-language spacing.
    const tagGrowth = tag.height - textBlock(TAGLINES, 'bn', c.tagSize).height;
    middle -= tagGrowth / 2 + (hint.height - TAGLINE_LINE * c.story.hintSize);
  }
  const place = (block, top) => block.lines.map(({ offset, ...line }) => ({ ...line, top: Math.round(top + offset) }));
  let layout;
  if (c.layout === 'stack') {
    const top = Math.round(middle - (RING_SPAN_Y * c.markSize + c.gap + c.cap + tagH) / 2);
    const wordTop = Math.round(top + RING_SPAN_Y * c.markSize + c.gap);
    layout = {
      mark: { left: Math.round((c.width - c.markSize) / 2), top: Math.round(top - RING_INSET_Y * c.markSize), size: c.markSize },
      word: { ...word, left: Math.round((c.width - wordW) / 2), top: wordTop },
      lines: tag ? place(tag, wordTop + c.cap + c.tagGap) : [],
    };
  } else {
    // The row (mark beside wordmark) sits above the tagline; the pair is centred as a group.
    const rowH = Math.max(RING_SPAN_Y * c.markSize, c.cap);
    const groupTop = middle - (rowH + tagH) / 2;
    const rowMiddle = groupTop + rowH / 2;
    const left = Math.round((c.width - (RING_SPAN_X * c.markSize + c.gap + wordW)) / 2);
    layout = {
      mark: { left: Math.round(left - RING_INSET_X * c.markSize), top: Math.round(rowMiddle - c.markSize / 2), size: c.markSize },
      word: { ...word, left: Math.round(left + RING_SPAN_X * c.markSize + c.gap), top: Math.round(rowMiddle - c.cap / 2) },
      lines: tag ? place(tag, groupTop + rowH + c.tagGap) : [],
    };
  }
  if (hint) {
    // The hint's block ends where a single line starting at hintTop would, so it grows upward.
    const bottom = c.story.hintTop + TAGLINE_LINE * c.story.hintSize;
    layout.lines.push(...place(hint, bottom - hint.height).map((l) => ({ ...l, hint: true })));
  }
  return layout;
}

/** Paints a design into RGBA bytes; colours as renderOgBannerRgba takes them, no `bg` = transparent. */
export function renderCoverRgba(c, colors, variant = 'bn') {
  const { mark, word } = coverLayout(c, variant);
  return renderBannerRgba({ ...colors, mark, word, width: c.width, height: c.height, decor: c.decor });
}
