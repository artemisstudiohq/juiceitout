// Builds the PNG/JPG images used in emails (email apps don't reliably show SVG or WebP).
// Run with: node scripts/build-email-assets.mjs   (outputs to public/email/)
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';

const IN = 'public/images/';
const OUT = 'public/email/';
await mkdir(OUT, { recursive: true });

// Wavy edges, like the torn-paper edges in the Figma mail designs. White on transparent,
// so one image works on any background colour.
const W = 1000, H = 48, PERIOD = 40, MID = 24, AMP = 9;
let line = `M0 ${MID}`;
for (let x = 0; x < W; x += PERIOD) {
  line += ` Q${x + PERIOD / 4} ${MID - AMP} ${x + PERIOD / 2} ${MID} T${x + PERIOD} ${MID}`;
}
const svg = (d) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><path d="${d}" fill="#fff"/></svg>`);
// White below the wave: sits at the bottom of a coloured block.
await sharp(svg(`${line} L${W} ${H} L0 ${H} Z`)).png().toFile(OUT + 'wave-bottom.png');
// White above the wave: sits at the top of a coloured block.
await sharp(svg(`${line} L${W} 0 L0 0 Z`)).png().toFile(OUT + 'wave-top.png');

await sharp(IN + 'logo.svg', { density: 400 }).resize({ width: 200 }).png().toFile(OUT + 'logo.png');
await sharp(IN + 'jio-book.webp').resize({ width: 760 }).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(OUT + 'journals.png');
await sharp(IN + 'hero-book.webp').png({ compressionLevel: 9 }).toFile(OUT + 'cover.png');
await sharp(IN + 'pocket-buddy.webp').resize({ width: 760 }).png({ compressionLevel: 9, palette: true, quality: 90 }).toFile(OUT + 'pocket-buddy.png');
await sharp(IN + 'gallery-2.webp').resize({ width: 900 }).jpeg({ quality: 82, mozjpeg: true }).toFile(OUT + 'box.jpg');
await sharp(IN + 'gallery-1.webp').resize({ width: 900 }).jpeg({ quality: 82, mozjpeg: true }).toFile(OUT + 'gift-box.jpg');
await sharp(IN + 'gallery-wide.webp').resize({ width: 900 }).jpeg({ quality: 82, mozjpeg: true }).toFile(OUT + 'collection.jpg');
console.log('Email images written to', OUT);
