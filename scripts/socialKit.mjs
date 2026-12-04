/**
 * scripts/socialKit.mjs — the brand kit in `brand/`: every logo, profile picture, cover, post and
 * story image each social platform needs, in a dark and a light look, plus a README index.
 *
 * Imported by scripts/logo.mjs, which calls writeSocialKit. Importing this module writes nothing.
 *
 * WHY `brand/` and not client/public: nothing in the app links these files, and client/public is
 * copied into every production build, so a hundred unused images would ship with the site.
 *
 * The layouts and painting are scripts/coverBanner.mjs; the Bangla tagline (and the Instagram
 * story's hint and sticker slot) are drawn on top by scripts/socialTagline.mjs in a headless Chrome
 * or Edge. Images without text (profile pictures, logos) need no browser.
 */

import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildLogoMarkSvg } from '../client/src/services/logoMark.ts';
import { encodePng } from './logoPng.mjs';
import { layoutWordmark } from './ogBanner.mjs';
import { DESIGNS as D, autoDesign, profileDesign, lockupDesign, coverLayout, renderCoverRgba, TAGLINES, TAGLINE_LINE, VARIANTS } from './coverBanner.mjs';
import { drawTagline } from './socialTagline.mjs';

/** A transparent mark filling its canvas (logo files, the YouTube watermark). */
const bareMark = (size) => ({ width: size, height: size, layout: 'mark', markSize: size, decor: [] });

/**
 * Each platform's images: [file stem, design, what it is for]. A `transparent` item has no
 * background and is written `-on-dark` / `-on-light` (for use ON that kind of background) instead
 * of `-dark` / `-light`. Sizes follow each platform's own recommendation, or more where a larger
 * upload stays sharper.
 */
export const PLATFORMS = [
  {
    dir: 'facebook', name: 'Facebook', items: [
      ['profile', profileDesign(720), 'Page profile picture (shown as a circle)'],
      ['cover', D.facebookCover, 'Page cover photo (desktop 820×312, phones crop the middle)'],
      ['post-square', D.square, 'Feed post'],
      ['post-portrait', D.portrait, 'Feed post, 4:5 (takes more of the feed)'],
      ['link-post', D.linkPost, 'Post with a link, landscape'],
      ['story', D.vertical, 'Story'],
    ],
  },
  {
    dir: 'instagram', name: 'Instagram', items: [
      ['profile', profileDesign(1080), 'Profile picture (shown as a circle)'],
      ['post-square', D.square, 'Feed post'],
      ['post-portrait', D.portrait, 'Feed post, 4:5 (takes more of the feed)'],
      ['story', D.instagramStory, 'Story: put the link sticker on the dashed slot'],
      ['reel-cover', D.vertical, 'Reel cover (the grid shows the middle 3:4)'],
    ],
  },
  {
    dir: 'linkedin', name: 'LinkedIn', items: [
      ['logo', profileDesign(400), 'Company page logo / profile photo'],
      ['company-cover', D.linkedinCompanyCover, 'Company page cover (1128×191, drawn at twice the size)'],
      ['personal-cover', autoDesign(1584, 396, 'row'), 'Personal profile background'],
      ['post', D.linkPost, 'Post image, landscape'],
      ['post-square', D.square, 'Post image, square'],
    ],
  },
  {
    dir: 'whatsapp', name: 'WhatsApp', items: [
      ['profile', profileDesign(640), 'Business profile / channel picture (shown as a circle)'],
      ['status', D.vertical, 'Status update'],
      ['post-square', D.square, 'Image to send in chats or a channel'],
    ],
  },
  {
    dir: 'youtube', name: 'YouTube', items: [
      ['profile', profileDesign(800), 'Channel picture (shown as a circle)'],
      ['banner', D.youtubeBanner, 'Channel banner (phones show only the middle 1546×423)'],
      ['thumbnail', D.thumbnail, 'Video thumbnail'],
      ['shorts-cover', D.vertical, 'Shorts cover'],
      ['watermark', bareMark(150), 'Video watermark (Customisation → Branding)', true],
    ],
  },
  {
    dir: 'x', name: 'X (Twitter)', items: [
      ['profile', profileDesign(400), 'Profile picture (shown as a circle)'],
      ['header', D.xHeader, 'Header photo'],
      ['post', autoDesign(1600, 900, 'row'), 'Post image, 16:9'],
      ['post-square', D.square, 'Post image, square'],
    ],
  },
  {
    dir: 'pinterest', name: 'Pinterest', items: [
      ['profile', profileDesign(400), 'Profile picture (shown as a circle)'],
      ['cover', autoDesign(1920, 1080, 'row'), 'Profile cover, 16:9'],
      ['pin', autoDesign(1000, 1500, 'stack'), 'Pin, 2:3'],
    ],
  },
  {
    dir: 'tiktok', name: 'TikTok', items: [
      ['profile', profileDesign(400), 'Profile picture (shown as a circle)'],
      ['video-cover', D.vertical, 'Video cover'],
    ],
  },
  {
    dir: 'discord', name: 'Discord', items: [
      ['server-icon', profileDesign(512), 'Server icon (shown as a circle)'],
      ['server-banner', autoDesign(960, 540, 'row'), 'Server banner, 16:9'],
      ['invite-splash', autoDesign(1920, 1080, 'row'), 'Invite background (splash), 16:9'],
    ],
  },
  {
    dir: 'telegram', name: 'Telegram', items: [
      ['profile', profileDesign(640), 'Channel or group photo (shown as a circle)'],
      ['post', D.thumbnail, 'Channel post image'],
      ['story', D.vertical, 'Story'],
    ],
  },
];

/** The logo files: the mark, a horizontal and a stacked lockup, each as PNG and SVG. */
const LOGOS = [
  ['mark', bareMark(1024), 'The mark alone'],
  ['lockup-horizontal', lockupDesign('row', 160), 'Mark beside the name: letterheads, headers, wide spaces'],
  ['lockup-stacked', lockupDesign('stack', 160), 'Mark above the name: square spaces, stickers, packaging'],
];

const f = (n) => Number(n.toFixed(2));

/** A lockup or mark as SVG, the same geometry the PNG painter uses. No `bg` = transparent. */
export function designSvg(c, { bg, ring1, ring2, text }) {
  const { mark, word } = coverLayout(c);
  const markSvg = buildLogoMarkSvg({ size: mark.size, ring1, ring2 })
    .replace('<svg ', `<svg x="${mark.left}" y="${mark.top}" `)
    .replace(' aria-hidden="true"', '');
  let letters = '';
  if (word) {
    const ink = [text, ring1, ring2];
    letters = layoutWordmark('EXPLOORO', word).map((g) => {
      const parts = g.parts.map((p) => {
        if (Array.isArray(p)) return `<line x1="${f(p[0])}" y1="${f(p[1])}" x2="${f(p[2])}" y2="${f(p[3])}"/>`;
        if (p.to - p.from >= 2 * Math.PI - 1e-9) return `<circle cx="${f(p.cx)}" cy="${f(p.cy)}" r="${f(p.r)}"/>`;
        const at = (a) => `${f(p.cx + p.r * Math.cos(a))} ${f(p.cy + p.r * Math.sin(a))}`;
        return `<path d="M${at(p.from)} A${f(p.r)} ${f(p.r)} 0 ${p.to - p.from > Math.PI ? 1 : 0} 1 ${at(p.to)}"/>`;
      });
      return `<g transform="translate(${g.x} ${word.top})" stroke="${ink[g.ring]}">${parts.join('')}</g>`;
    }).join('');
    letters = `<g fill="none" stroke-width="${word.stroke}" stroke-linecap="round" stroke-linejoin="round">${letters}</g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${c.width} ${c.height}" width="${c.width}" height="${c.height}" role="img" aria-label="Explooro">`
    + `${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ''}${markSvg}${letters}</svg>\n`;
}

/** Does a design carry words (a tagline or the story hint), so it comes in every text variant? */
const hasText = (c) => coverLayout(c).lines.length > 0;

function readme(skipped) {
  const variants = Object.keys(VARIANTS).join(',');
  const files = (stem, c, transparent, ext = 'png') => {
    if (transparent) return `\`${stem}-on-{dark,light}.${ext}\``;
    return hasText(c) ? `\`${stem}-{dark,light}-{${variants}}.png\`` : `\`${stem}-{dark,light}.png\``;
  };
  const lines = [
    '# Explooro brand kit',
    '',
    'Generated by `node scripts/logo.mjs --write` (scripts/socialKit.mjs). Do not edit these files by',
    'hand: change the master colour, the taglines (`TAGLINES` in scripts/coverBanner.mjs) or a layout and',
    're-run the command. The images with text need Chrome or Edge on the machine (scripts/socialTagline.mjs).',
    '',
    'How the file names read:',
    '',
    '- `-dark` / `-light`: a dark or a light background.',
    '- `-on-dark` / `-on-light` (logos, the watermark): no background; use it ON a dark or a light surface.',
    `- \`-bn\`, \`-en\`, \`-bn-en\` (images with a tagline): the line under the logo in Bangla ("${TAGLINES.bn}"),`,
    `  in English ("${TAGLINES.en}"), or both, Bangla first. Profile pictures and logos have no text, so no language.`,
    '',
    'In the tables, `{a,b}` means one file for each: `cover-{dark,light}-{bn,en,bn-en}.png` is six files.',
    '',
    '## Logo (`logo/`)',
    '',
    '| Files | Size | Use |',
    '| :--- | :--- | :--- |',
    ...LOGOS.map(([stem, c, use]) => `| ${files(stem, c, true)}, ${files(stem, c, true, 'svg')} | ${c.width}×${c.height} | ${use} |`),
  ];
  for (const p of PLATFORMS) {
    lines.push('', `## ${p.name} (\`${p.dir}/\`)`, '', '| Files | Size | Use |', '| :--- | :--- | :--- |');
    for (const [stem, c, use, transparent] of p.items) lines.push(`| ${files(stem, c, transparent)} | ${c.width}×${c.height} | ${use} |`);
  }
  if (skipped) lines.push('', `> ${skipped} images with text were not regenerated on the last run (no browser found).`);
  return lines.join('\n') + '\n';
}

/**
 * Writes the kit into `outDir`. `looks` is { dark, light }, each { colors: { bg, ring1, ring2, text },
 * tagline } (the tagline's colour); `fonts` is { bn, en }, paths to the WOFF2 files. Every image
 * with text is written once per text variant (VARIANTS). Without a `browser` those are left as they
 * are. Returns { written, skipped }.
 */
export function writeSocialKit({ outDir, looks, browser, fonts }) {
  // WHY clear only with a browser: without one the text images are skipped, and the committed
  // copies must survive. With one, clearing drops files a renamed or removed item left behind.
  const dirs = ['logo', ...PLATFORMS.map((p) => p.dir)];
  if (browser) for (const d of dirs) rmSync(join(outDir, d), { recursive: true, force: true });
  for (const d of dirs) mkdirSync(join(outDir, d), { recursive: true });

  let written = 0;
  let skipped = 0;
  const write = (path, bytes) => { writeFileSync(path, bytes); written++; };

  for (const [stem, c] of LOGOS) {
    for (const [name, look] of Object.entries(looks)) {
      const colors = { ...look.colors, bg: null };
      write(join(outDir, 'logo', `${stem}-on-${name}.png`), encodePng(c.width, c.height, renderCoverRgba(c, colors)));
      write(join(outDir, 'logo', `${stem}-on-${name}.svg`), designSvg(c, colors));
    }
  }

  for (const p of PLATFORMS) {
    for (const [stem, c, , transparent] of p.items) {
      for (const [name, look] of Object.entries(looks)) {
        const colors = transparent ? { ...look.colors, bg: null } : look.colors;
        const stemLook = `${stem}-${transparent ? 'on-' : ''}${name}`;
        if (!hasText(c)) {
          write(join(outDir, p.dir, `${stemLook}.png`), encodePng(c.width, c.height, renderCoverRgba(c, colors)));
          continue;
        }
        for (const variant of Object.keys(VARIANTS)) {
          if (!browser) {
            skipped++;
            continue;
          }
          write(join(outDir, p.dir, `${stemLook}-${variant}.png`), drawTagline({
            browser,
            png: encodePng(c.width, c.height, renderCoverRgba(c, colors, variant)),
            width: c.width, height: c.height,
            lines: coverLayout(c, variant).lines, lineHeight: TAGLINE_LINE, fonts,
            color: look.tagline, hintColor: look.colors.text,
            story: c.story, accent: look.colors.ring1,
          }));
        }
      }
    }
  }

  writeFileSync(join(outDir, 'README.md'), readme(skipped));
  return { written, skipped };
}
