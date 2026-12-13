// Side-by-side contact sheet: node scripts/montage.mjs <out.png> <scale> <a.png> <b.png> ...
import { createRequire } from 'node:module';
const require = createRequire(process.cwd() + '/package.json');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const fs = require('node:fs');
const [dst, scale, ...srcs] = process.argv.slice(2);
const imgs = await Promise.all(srcs.map((s) => loadImage(fs.readFileSync(s))));
const s = Number(scale);
const W = imgs.reduce((a, i) => a + i.width * s + 16, 0);
const H = Math.max(...imgs.map((i) => i.height * s));
const c = createCanvas(W, H);
const ctx = c.getContext('2d');
ctx.fillStyle = '#888'; ctx.fillRect(0, 0, W, H);
let x = 0;
for (const i of imgs) { ctx.drawImage(i, x, 0, i.width * s, i.height * s); x += i.width * s + 16; }
fs.writeFileSync(dst, c.toBuffer('image/png'));
