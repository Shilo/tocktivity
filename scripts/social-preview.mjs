// Compose the checked-in 1280 × 640 share image from local artwork and type.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const fromRoot = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url)).replaceAll('\\', '/');
// The card has a known light ground, so rasterise the SVG's default ink.
const logo = readFileSync(fromRoot('public/brand/inline.svg'), 'utf8').replace(/<style>[\s\S]*?<\/style>/, '');
const image = execFileSync('magick', [
  fromRoot('docs/design/branding/social-backdrop.jpg'),
  '-gravity', 'NorthWest',
  '(', '-background', 'none', 'RSVG:-', '-resize', '324x', ')',
  '-geometry', '+72+117', '-composite',
  '-fill', '#091c45', '-font', fromRoot('src/assets/fonts/pdf/RedHatText-SemiBold.ttf'),
  '-kerning', '-1', '-pointsize', '62',
  '-annotate', '+77+238', 'Make every tick',
  '-annotate', '+77+308', 'and tock count.',
  '-font', fromRoot('src/assets/fonts/pdf/RedHatText-Regular.ttf'),
  '-kerning', '0', '-pointsize', '27',
  '-annotate', '+81+413', 'Track your hours and bill for your work.',
  '-strip', 'PNG24:-',
], { input: logo, maxBuffer: 4 * 1024 * 1024 });

writeFileSync(fromRoot('public/og.png'), image);
console.log('Wrote public/og.png.');
