/**
 * scripts/coverBanner.mjs — paints the social media images in `client/public/social/` (covers,
 * channel art, post and story images) with no dependencies.
 *
 * Imported by scripts/logo.mjs, which writes the files. This module only exports functions and
 * constants: importing it writes nothing.
 *
 * What it draws: the same mark and wordmark as the OG banner (scripts/ogBanner.mjs) on the theme's
 * dark ink, with faint copies of the mark for texture, and the Bangla TAGLINE below them. This
 * module paints everything but the tagline; scripts/socialTagline.mjs writes that on top, because
 * Bangla needs a real font and text shaper (conjuncts, vowel signs that move), which only a browser
 * has here. Wide canvases put the mark beside the
 * wordmark (`row`); square and tall ones put it above (`stack`).
 *
 * WHY each canvas and safe area:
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
 */

import { renderBannerRgba, wordmarkWidth } from './ogBanner.mjs';

/** The mark's rings fill x 4.5–95.5 and y 19.5–80.5 of its 0..100 box (services/logoMark.ts). */
const RING_INSET_X = 0.045;
const RING_SPAN_X = 0.91;
const RING_INSET_Y = 0.195;
const RING_SPAN_Y = 0.61;

/**
 * Each image: canvas size, `row` or `stack`, the wordmark's cap height, stroke and tracking, the
 * mark's box size, the space between the rings and the wordmark, an optional `lift` (px the lockup
 * sits above the middle) and the decor marks as [centre x, centre y, size].
 */
export const COVERS = {
  facebook: {
    file: 'facebook-cover.png', width: 1640, height: 720, layout: 'row',
    cap: 104, stroke: 21, tracking: 12, markSize: 256, gap: 52,
    tagSize: 44, tagGap: 34,
    decor: [[170, 150, 96], [260, 590, 56], [1470, 140, 52], [1500, 560, 110]],
  },
  x: {
    file: 'x-cover.png', width: 1500, height: 500, layout: 'row',
    cap: 88, stroke: 18, tracking: 10, markSize: 216, gap: 44,
    tagSize: 38, tagGap: 28,
    decor: [[140, 110, 72], [1360, 100, 44], [1380, 390, 96]],
  },
  youtube: {
    file: 'youtube-banner.png', width: 2560, height: 1440, layout: 'row',
    cap: 112, stroke: 22, tracking: 13, markSize: 280, gap: 56,
    tagSize: 48, tagGap: 36,
    decor: [[420, 330, 150], [560, 1130, 90], [2120, 300, 80], [2160, 1100, 170]],
  },
  youtubeThumbnail: {
    file: 'youtube-thumbnail.png', width: 1280, height: 720, layout: 'stack',
    cap: 92, stroke: 18, tracking: 10, markSize: 280, gap: 56,
    tagSize: 40, tagGap: 34,
    decor: [[160, 150, 80], [230, 580, 50], [1100, 130, 46], [1130, 540, 104]],
  },
  linkedin: {
    file: 'linkedin-cover.png', width: 2256, height: 382, layout: 'row',
    cap: 72, stroke: 15, tracking: 8, markSize: 176, gap: 36,
    tagSize: 32, tagGap: 20,
    decor: [[260, 90, 64], [1980, 100, 48], [2080, 280, 80]],
  },
  linkedinPost: {
    file: 'linkedin-post.png', width: 1200, height: 627, layout: 'row',
    cap: 76, stroke: 16, tracking: 9, markSize: 190, gap: 40,
    tagSize: 34, tagGap: 26,
    decor: [[130, 120, 66], [190, 510, 42], [1060, 110, 40], [1080, 480, 86]],
  },
  square: {
    file: 'post-square.png', width: 1080, height: 1080, layout: 'stack',
    cap: 100, stroke: 20, tracking: 11, markSize: 340, gap: 70,
    tagSize: 46, tagGap: 44,
    decor: [[150, 160, 90], [200, 900, 56], [920, 150, 50], [920, 880, 120]],
  },
  portrait: {
    file: 'post-portrait.png', width: 1080, height: 1350, layout: 'stack',
    cap: 100, stroke: 20, tracking: 11, markSize: 360, gap: 74,
    tagSize: 48, tagGap: 50,
    decor: [[150, 190, 96], [200, 1130, 60], [920, 170, 52], [910, 1100, 130]],
  },
  // WHY its own design (owner, 2026-12-04): Instagram has no swipe-up, only the link sticker, so the
  // story leaves a marked slot for that sticker under a "tap the link below" hint. Instagram covers
  // about the top 250 px (progress bar, profile) and the bottom 340 px (reply bar): the lockup,
  // hint and slot all sit between them.
  instagramStory: {
    file: 'instagram-story.png', width: 1080, height: 1920, layout: 'stack', lift: 300,
    cap: 96, stroke: 20, tracking: 11, markSize: 360, gap: 70,
    tagSize: 46, tagGap: 46,
    story: { hint: 'নিচের লিংকে চাপুন', hintTop: 1030, hintSize: 44, arrowTop: 1112, slotTop: 1180, slotWidth: 640, slotHeight: 150 },
    decor: [[150, 330, 90], [930, 300, 50], [160, 1500, 70], [920, 1480, 110]],
  },
  vertical: {
    file: 'story-vertical.png', width: 1080, height: 1920, layout: 'stack', lift: 220,
    cap: 92, stroke: 19, tracking: 10, markSize: 380, gap: 76,
    tagSize: 46, tagGap: 48,
    decor: [[160, 240, 110], [190, 1180, 64], [900, 210, 56], [820, 1120, 120]],
  },
};

/**
 * The Bangla line under the lockup on every social image, chosen by the owner on 2026-12-04.
 * WHY no "#১" claim: an advertised superlative has to be provable.
 */
export const TAGLINE = 'কিনুন, শেয়ার করুন, আয় করুন';

/** The tagline's line box, as a share of its font size: room for the matra above and ু/ূ below. */
export const TAGLINE_LINE = 1.4;

/**
 * Where the mark, the wordmark and the tagline go on an image, centred as one group. `tagline` is
 * { top, size }: the top of a line box TAGLINE_LINE × size tall, centred across the canvas.
 */
export function coverLayout(key) {
  const c = COVERS[key];
  const word = { cap: c.cap, stroke: c.stroke, tracking: c.tracking };
  const wordW = wordmarkWidth(word);
  const middle = c.height / 2 - (c.lift ?? 0);
  const tagH = TAGLINE_LINE * c.tagSize;
  if (c.layout === 'stack') {
    const top = Math.round(middle - (RING_SPAN_Y * c.markSize + c.gap + c.cap + c.tagGap + tagH) / 2);
    const wordTop = Math.round(top + RING_SPAN_Y * c.markSize + c.gap);
    return {
      mark: { left: Math.round((c.width - c.markSize) / 2), top: Math.round(top - RING_INSET_Y * c.markSize), size: c.markSize },
      word: { ...word, left: Math.round((c.width - wordW) / 2), top: wordTop },
      tagline: { top: wordTop + c.cap + c.tagGap, size: c.tagSize },
    };
  }
  // The row (mark beside wordmark) sits above the tagline; the pair is centred as a group.
  const rowH = Math.max(RING_SPAN_Y * c.markSize, c.cap);
  const groupTop = middle - (rowH + c.tagGap + tagH) / 2;
  const rowMiddle = groupTop + rowH / 2;
  const left = Math.round((c.width - (RING_SPAN_X * c.markSize + c.gap + wordW)) / 2);
  return {
    mark: { left: Math.round(left - RING_INSET_X * c.markSize), top: Math.round(rowMiddle - c.markSize / 2), size: c.markSize },
    word: { ...word, left: Math.round(left + RING_SPAN_X * c.markSize + c.gap), top: Math.round(rowMiddle - c.cap / 2) },
    tagline: { top: Math.round(groupTop + rowH + c.tagGap), size: c.tagSize },
  };
}

/** Paints an image into opaque RGBA bytes; colours as renderOgBannerRgba takes them. */
export function renderCoverRgba(key, colors) {
  const c = COVERS[key];
  const { mark, word } = coverLayout(key);
  return renderBannerRgba({ ...colors, mark, word, width: c.width, height: c.height, decor: c.decor });
}
