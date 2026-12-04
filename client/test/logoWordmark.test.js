/**
 * The top bar's drawn wordmark (client/src/services/logoWordmark.ts) must use the same letters as
 * the banners (scripts/ogBanner.mjs), drawn with the same pen.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { wordmarkGlyph, buildWordmarkSvg, WORDMARK_STROKE, WORDMARK_CAP } from '../src/services/logoWordmark.ts';
import { layoutWordmark } from '../../scripts/ogBanner.mjs';

test('logo wordmark glyphs equal the banner glyphs', () => {
  for (const stroke of [WORDMARK_STROKE, 21]) {
    const banner = layoutWordmark('EXPLOORO', { cap: WORDMARK_CAP, stroke, tracking: 9, left: 0 });
    [...'EXPLOORO'].forEach((letter, i) => {
      const mine = wordmarkGlyph(letter, WORDMARK_CAP, stroke);
      assert.equal(mine.width, banner[i].width, `${letter} width`);
      assert.deepEqual(mine.parts, banner[i].parts, `${letter} strokes (pen ${stroke})`);
    });
  }
});

test('the wordmark SVG uses the banner pen and colours the OO with the rings', () => {
  const svg = buildWordmarkSvg();
  assert.match(svg, /stroke-width="16"/, 'owner chose the banner weight over bold (2026-12-04)');
  assert.match(svg, /^<svg [^>]*aria-hidden="true"/);
  assert.match(svg, /stroke="currentColor"/);
  assert.match(svg, /var\(--logo-ring-2/);
  assert.equal((svg.match(/<path /g) || []).length, 3);
});
