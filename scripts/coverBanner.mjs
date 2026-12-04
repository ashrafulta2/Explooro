/**
 * scripts/coverBanner.mjs — paints the Facebook and X cover images
 * (`client/public/social/facebook-cover.png`, `client/public/social/x-cover.png`) with no dependencies.
 *
 * Imported by scripts/logo.mjs, which writes the files. This module only exports functions and
 * constants: importing it writes nothing.
 *
 * What it draws: the same mark and wordmark as the OG banner (scripts/ogBanner.mjs), side by side as
 * one horizontal lockup on the theme's dark ink, with faint copies of the mark in the corners.
 *
 * WHY each canvas and safe area:
 * - Facebook shows a cover at 820×312 on desktop and crops it to the middle 640×360 on phones, so the
 *   file is 820×360 at twice the pixels (1640×720) and the lockup sits inside the middle 1280×624,
 *   the part both layouts show.
 * - X shows a header at 1500×500, crops about 60 px off the top and bottom on some screens, and puts
 *   the profile picture over the bottom-left corner. The lockup is centred, well clear of both, and
 *   no decor mark goes in that corner.
 */

import { renderBannerRgba, wordmarkWidth } from './ogBanner.mjs';

/** The mark's rings fill x 4.5–95.5 and y 19.5–80.5 of its 0..100 box (services/logoMark.ts). */
const RING_INSET = 0.045;
const RING_SPAN = 0.91;

/**
 * Each cover: canvas size, the wordmark's cap height and stroke, the mark's box size, the space
 * between the rings and the first letter, and the decor marks as [centre x, centre y, size].
 */
export const COVERS = {
  facebook: {
    file: 'facebook-cover.png',
    width: 1640,
    height: 720,
    cap: 104,
    stroke: 21,
    tracking: 12,
    markSize: 256,
    gap: 52,
    decor: [
      [170, 150, 96],
      [260, 590, 56],
      [1470, 140, 52],
      [1500, 560, 110],
    ],
  },
  x: {
    file: 'x-cover.png',
    width: 1500,
    height: 500,
    cap: 88,
    stroke: 18,
    tracking: 10,
    markSize: 216,
    gap: 44,
    decor: [
      [140, 110, 72],
      [1360, 100, 44],
      [1380, 390, 96],
    ],
  },
};

/** Where the mark and wordmark go on a cover, centred as one lockup. */
export function coverLayout(key) {
  const c = COVERS[key];
  const word = { cap: c.cap, stroke: c.stroke, tracking: c.tracking };
  const lockup = RING_SPAN * c.markSize + c.gap + wordmarkWidth(word);
  const visibleLeft = Math.round((c.width - lockup) / 2);
  const middle = c.height / 2;
  return {
    mark: { left: Math.round(visibleLeft - RING_INSET * c.markSize), top: Math.round(middle - c.markSize / 2), size: c.markSize },
    word: { ...word, left: Math.round(visibleLeft + RING_SPAN * c.markSize + c.gap), top: Math.round(middle - c.cap / 2) },
  };
}

/** Paints a cover into opaque RGBA bytes; colours as renderOgBannerRgba takes them. */
export function renderCoverRgba(key, colors) {
  const c = COVERS[key];
  return renderBannerRgba({ ...colors, ...coverLayout(key), width: c.width, height: c.height, decor: c.decor });
}
