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

import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { buildLogoMarkSvg } from '../client/src/services/logoMark.ts';
import { encodePng } from './logoPng.mjs';
import { layoutWordmark } from './ogBanner.mjs';
import { DESIGNS as D, autoDesign, profileDesign, highlightDesign, lockupDesign, coverLayout, renderCoverRgba, TAGLINES, TAGLINE_LINE, VARIANTS } from './coverBanner.mjs';
import { drawTagline } from './socialTagline.mjs';

/**
 * The Instagram highlight covers: [topic, icon, what the highlight holds]. The icons are the app's
 * own (ICONS in client/src/components/ui/icons.ts), copied as path data. WHY copied, not imported:
 * that module pulls in the UI's other services, and a brand asset should not move when a sidebar
 * icon is redrawn. `about` has no icon: it is the mark.
 */
const HIGHLIGHTS = [
  ['about', null, 'About Explooro'],
  ['shop', '<circle cx="8" cy="21" r="1.5"></circle><circle cx="19" cy="21" r="1.5"></circle><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"></path>', 'Products and shopping'],
  ['offers', '<path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82Z"></path><circle cx="7" cy="7" r="1" fill="currentColor"></circle>', 'Offers and deals'],
  ['flash-sale', '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>', 'Flash sales'],
  ['team-purchase', '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path>', 'Team purchases: buy together for a lower price'],
  ['partner','<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"></path><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"></path><path d="M2 7h20"></path><path d="M22 7v3a2 2 0 0 1-2 2v0a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12v0a2 2 0 0 1-2-2V7"></path>', 'Become an Explooro Partner: open a shop'],
  ['how-to', '<circle cx="12" cy="12" r="10"></circle><path d="M9.1 9a3 3 0 0 1 5.82 1c0 2-3 2-3 4"></path><line x1="12" y1="17" x2="12.01" y2="17"></line>', 'How it works, questions'],
  ['delivery', '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"></path><path d="M14 9h4l4 4v4a1 1 0 0 1-1 1h-2"></path><circle cx="7" cy="18" r="2"></circle><circle cx="17" cy="18" r="2"></circle>', 'Delivery'],
  ['reviews', '<polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>', 'Customer reviews'],
  ['contact', '<path d="M14 9a2 2 0 0 1-2 2H6l-4 4V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z"></path><path d="M18 9h2a2 2 0 0 1 2 2v11l-4-4h-6a2 2 0 0 1-2-2v-1"></path>', 'Contact and support'],
];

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
      ...HIGHLIGHTS.map(([topic, icon, use]) => [`highlight-${topic}`, highlightDesign(icon), `Highlight cover: ${use}`]),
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
  lines.push(
    '',
    '## Instagram highlight covers',
    '',
    'Post the cover as a story (or pick it from your phone when editing a highlight), then choose it as',
    'the highlight cover. Instagram shows a circle from the middle of the image; leave it centred.',
    'Name the highlight in Instagram itself: the covers carry no text.',
  );
  if (skipped) lines.push('', `> ${skipped} images with text or an icon were not regenerated on the last run (no browser found).`);
  return lines.join('\n') + '\n';
}

/**
 * Writes the kit into `outDir`. `looks` is { dark, light }, each { colors: { bg, ring1, ring2, text },
 * tagline } (the tagline's colour); `fonts` is { bn, en }, paths to the WOFF2 files. Every image
 * with text is written once per text variant (VARIANTS). Without a `browser` those are left as they
 * are. Returns { written, skipped }.
 */
export function writeSocialKit({ outDir, looks, browser, fonts }) {
  // WHY build in a staging folder and swap at the end (owner, 2026-12-04): a full run takes about
  // ten minutes, and clearing the real folders first left them empty all that while, which read as
  // a failure; a run that dies part-way also left a half kit. The swap also drops files a renamed or
  // removed item left behind. Without a browser the text images are skipped, so there is nothing
  // complete to swap in: the rest is written in place and the committed text images survive.
  const dirs = ['logo', ...PLATFORMS.map((p) => p.dir)];
  const build = browser ? join(outDir, '.staging') : outDir;
  if (browser) rmSync(build, { recursive: true, force: true });
  for (const d of dirs) mkdirSync(join(build, d), { recursive: true });

  let written = 0;
  let skipped = 0;
  const write = (path, bytes) => { writeFileSync(path, bytes); written++; };

  for (const [stem, c] of LOGOS) {
    for (const [name, look] of Object.entries(looks)) {
      const colors = { ...look.colors, bg: null };
      write(join(build, 'logo', `${stem}-on-${name}.png`), encodePng(c.width, c.height, renderCoverRgba(c, colors)));
      write(join(build, 'logo', `${stem}-on-${name}.svg`), designSvg(c, colors));
    }
  }

  for (const p of PLATFORMS) {
    for (const [stem, c, , transparent] of p.items) {
      for (const [name, look] of Object.entries(looks)) {
        const colors = transparent ? { ...look.colors, bg: null } : look.colors;
        const stemLook = `${stem}-${transparent ? 'on-' : ''}${name}`;
        const { icon } = coverLayout(c);
        if (icon) {
          // A highlight cover: no words, so no language versions, but the icon needs the browser.
          if (!browser) {
            skipped++;
            continue;
          }
          write(join(build, p.dir, `${stemLook}.png`), drawTagline({
            browser, png: encodePng(c.width, c.height, renderCoverRgba(c, colors)),
            width: c.width, height: c.height, lines: [], lineHeight: TAGLINE_LINE, fonts,
            accent: look.colors.ring1, icon: { ...icon, svg: c.icon },
          }));
          continue;
        }
        if (!hasText(c)) {
          write(join(build, p.dir, `${stemLook}.png`), encodePng(c.width, c.height, renderCoverRgba(c, colors)));
          continue;
        }
        for (const variant of Object.keys(VARIANTS)) {
          if (!browser) {
            skipped++;
            continue;
          }
          write(join(build, p.dir, `${stemLook}-${variant}.png`), drawTagline({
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

  if (browser) {
    for (const d of dirs) {
      rmSync(join(outDir, d), { recursive: true, force: true });
      renameSync(join(build, d), join(outDir, d));
    }
    rmSync(build, { recursive: true, force: true });
  }
  writeFileSync(join(outDir, 'README.md'), readme(skipped));
  return { written, skipped };
}
