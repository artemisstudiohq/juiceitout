/**
 * HTML email layout based on the Figma "Mail & Socials" designs: a coloured header
 * card with the logo tab, a big headline and a product image; a greeting and
 * body; an optional coloured band with point cards; a closing line, a big
 * button and "The JIO Team". Table-based with inline styles so it renders in
 * Gmail, Outlook and Apple Mail. Pure functions (no env), so it can be tested.
 */
import { renderMarkdown } from '../markdown';

export const THEMES = {
  orange: { label: 'Orange', bg: '#E87721', fg: '#FFFFFF', display: false },
  green: { label: 'Green', bg: '#17B882', fg: '#FFFFFF', display: false },
  tomato: { label: 'Red-orange', bg: '#FE572A', fg: '#000000', display: true },
  lime: { label: 'Lime', bg: '#DAFF02', fg: '#000000', display: true },
  purple: { label: 'Purple', bg: '#6456CA', fg: '#FFFFFF', display: false },
  pink: { label: 'Pink', bg: '#FFA0CA', fg: '#000000', display: true },
} as const;
export type ThemeKey = keyof typeof THEMES;

export const BANDS = {
  tomato: { label: 'Red-orange', bg: '#E2462A', fg: '#FFFFFF' },
  purple: { label: 'Purple', bg: '#6456CA', fg: '#FFFFFF' },
  pink: { label: 'Pink', bg: '#FFA0CA', fg: '#000000' },
  green: { label: 'Green', bg: '#17B882', fg: '#FFFFFF' },
  orange: { label: 'Orange', bg: '#E87721', fg: '#FFFFFF' },
} as const;
export type BandKey = keyof typeof BANDS;

/** Product pictures in public/email/. `bg` fills the card behind transparent PNGs. */
export const IMAGES = {
  journals: { label: 'Two journals', file: 'journals.png', bg: '#1C9E6B', pad: true },
  cover: { label: 'Journal cover', file: 'cover.png', bg: '', pad: false },
  pocket: { label: 'Pocket Buddy', file: 'pocket-buddy.png', bg: '#FFCF57', pad: true },
  box: { label: 'Gift box (photo)', file: 'box.jpg', bg: '', pad: false },
  gift: { label: 'Journals in the box (photo)', file: 'gift-box.jpg', bg: '', pad: false },
  workbook: { label: 'The Yes Check workbook', file: 'yes-check.png', bg: '', pad: false },
  collection: { label: 'Full collection (photo)', file: 'collection.jpg', bg: '', pad: false },
} as const;
export type ImageKey = keyof typeof IMAGES | 'none' | 'upload';

export interface EmailContent {
  theme: ThemeKey;
  headline: string;
  subheadline: string;
  image: ImageKey;
  /** Absolute or site-relative URL of an uploaded image when image === 'upload'. */
  imageUrl?: string;
  /** "Hey {name}," — {name} becomes the person's first name, or "Juicer". */
  greeting: string;
  /** Markdown. */
  body: string;
  band: null | { color: BandKey; heading: string; points: string[]; image: ImageKey; imageUrl?: string };
  closing: string;
  button: null | { text: string; url: string };
  signoff: string;
  /** Extra block (already-escaped HTML) placed after the body, e.g. an order summary. */
  extraHtml?: string;
}

export interface RenderOptions {
  siteUrl: string;
  preheader?: string;
  /** Person's name; first word is used for {name}. */
  name?: string;
  unsubscribeUrl?: string;
  /** Why they're getting it, shown in the footer. */
  reason?: string;
}

const FONT = "'DM Sans', Helvetica, Arial, sans-serif";
const DISPLAY = "'Bebas Neue', Impact, 'Arial Narrow Bold', 'Helvetica Neue', Arial, sans-serif";
const WIDTH = 480;

export const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export const firstName = (name?: string) => (name ?? '').trim().split(/\s+/)[0] || 'Juicer';
const personalise = (s: string, name?: string) => s.replace(/\{name\}/gi, firstName(name));

const abs = (siteUrl: string, url: string) => (/^https?:\/\//i.test(url) ? url : siteUrl.replace(/\/$/, '') + '/' + url.replace(/^\//, ''));
const safeHref = (siteUrl: string, url: string) => (/^(https?:\/\/|\/|mailto:)/i.test(url.trim()) ? (url.startsWith('mailto:') ? url : abs(siteUrl, url.trim())) : siteUrl);

/** Markdown body with inline styles email apps keep. */
function bodyHtml(md: string, siteUrl: string, align: 'center' | 'left'): string {
  let html = renderMarkdown(md);
  html = html
    .replace(/<p>/g, `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:#111;text-align:${align};">`)
    .replace(/<h([23])>/g, (_m, n) => `<h${n} style="margin:8px 0 12px;font-family:${FONT};font-size:${n === '2' ? 22 : 18}px;line-height:1.3;color:#000;text-align:${align};">`)
    .replace(/<ul>/g, `<ul style="margin:0 0 16px;padding-left:22px;font-family:${FONT};font-size:16px;line-height:1.6;color:#111;text-align:left;">`)
    .replace(/<ol>/g, `<ol style="margin:0 0 16px;padding-left:22px;font-family:${FONT};font-size:16px;line-height:1.6;color:#111;text-align:left;">`)
    .replace(/<blockquote>/g, `<blockquote style="margin:0 0 16px;padding:12px 16px;border-left:4px solid #6456CA;background:#F4F2FF;">`)
    .replace(/<img /g, `<img style="display:block;max-width:100%;height:auto;border:3px solid #000;border-radius:14px;margin:0 auto 16px;" `)
    .replace(/<a href="([^"]*)"/g, (_m, href) => `<a href="${esc(safeHref(siteUrl, href.replace(/&amp;/g, '&')))}" style="color:#6456CA;font-weight:700;"`);
  // Site-relative images (uploads) need the full address in an email.
  html = html.replace(/src="(\/[^"]*)"/g, (_m, src) => `src="${esc(abs(siteUrl, src))}"`);
  return html;
}

function imageCell(siteUrl: string, key: ImageKey, url: string | undefined, alt: string): string {
  if (key === 'none') return '';
  if (key === 'upload') {
    if (!url) return '';
    return `<img src="${esc(abs(siteUrl, url))}" width="${WIDTH - 80}" alt="${esc(alt)}" style="display:block;width:100%;max-width:100%;height:auto;border:3px solid #000;border-radius:16px;" />`;
  }
  const img = IMAGES[key];
  if (!img) return '';
  const src = esc(abs(siteUrl, `/email/${img.file}`));
  if (key === 'cover') {
    return `<img src="${src}" width="220" alt="${esc(alt)}" style="display:block;width:220px;max-width:70%;height:auto;margin:0 auto;border:8px solid #fff;border-radius:18px;" />`;
  }
  if (!img.pad) {
    return `<img src="${src}" width="${WIDTH - 80}" alt="${esc(alt)}" style="display:block;width:100%;max-width:100%;height:auto;border:3px solid #000;border-radius:16px;" />`;
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr><td align="center" bgcolor="${img.bg}" style="background:${img.bg};border:3px solid #000;border-radius:16px;padding:14px 18px;">
    <img src="${src}" width="${WIDTH - 140}" alt="${esc(alt)}" style="display:block;width:100%;max-width:${WIDTH - 140}px;height:auto;" />
  </td></tr></table>`;
}

/** Sign-off: earlier lines normal, the last line (the team name) bold, as in the designs. */
function signoffHtml(s: string): string {
  const lines = s.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return '';
  const last = lines.pop()!;
  const p = (text: string, bold: boolean, mb: number) =>
    `<p style="margin:0 0 ${mb}px;font-family:${FONT};font-size:16px;line-height:1.6;color:#000;text-align:center;${bold ? 'font-weight:700;' : ''}">${esc(text)}</p>`;
  return (lines.length ? p(lines.join(' '), false, 18) : '') + p(last, true, 26);
}

const wave = (siteUrl: string, which: 'top' | 'bottom') =>
  `<img src="${esc(abs(siteUrl, `/email/wave-${which}.png`))}" width="${WIDTH}" height="23" alt="" style="display:block;width:100%;max-width:${WIDTH}px;height:auto;" />`;

export function renderEmail(c: EmailContent, o: RenderOptions): string {
  const theme = THEMES[c.theme] ?? THEMES.orange;
  const site = o.siteUrl.replace(/\/$/, '');
  const headline = esc(personalise(c.headline, o.name));
  const headlineHtml = theme.display
    ? `<h1 style="margin:0;font-family:${DISPLAY};font-weight:400;font-size:54px;line-height:0.95;letter-spacing:-0.5px;text-transform:uppercase;color:${theme.fg};">${headline}</h1>`
    : `<h1 style="margin:0;font-family:${FONT};font-weight:700;font-size:38px;line-height:1.12;letter-spacing:-1px;color:${theme.fg};">${headline}</h1>`;
  const sub = c.subheadline.trim()
    ? `<p style="margin:14px 0 0;font-family:${FONT};font-size:16px;line-height:1.5;color:${theme.fg};">${esc(c.subheadline).replace(/\n/g, '<br />')}</p>`
    : '';
  const hero = imageCell(site, c.image, c.imageUrl, c.image === 'workbook' ? 'Pages from The Yes Check workbook' : 'Juice It Out Ideas Journal');
  const greeting = c.greeting.trim()
    ? `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:1.6;color:#111;text-align:center;">${esc(personalise(c.greeting, o.name)).replace(esc(firstName(o.name)), `<strong><em>${esc(firstName(o.name))}</em></strong>`)}</p>`
    : '';

  let band = '';
  if (c.band && (c.band.heading.trim() || c.band.points.some((p) => p.trim()))) {
    const b = BANDS[c.band.color] ?? BANDS.tomato;
    const cards = c.band.points.filter((p) => p.trim()).map((p) => `
      <tr><td style="padding:0 0 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>
          <td bgcolor="#FFF9F0" style="background:#FFF9F0;border:1.5px solid #000;border-radius:8px;padding:14px 16px;font-family:${FONT};font-size:15px;line-height:1.5;color:#000;">${esc(personalise(p, o.name))}</td>
        </tr></table>
      </td></tr>`).join('');
    const bandImg = imageCell(site, c.band.image, c.band.imageUrl, 'Juice It Out');
    band = `
    <tr><td bgcolor="${b.bg}" style="background:${b.bg};">${wave(site, 'top')}</td></tr>
    <tr><td bgcolor="${b.bg}" style="background:${b.bg};padding:18px 20px 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${c.band.heading.trim() ? `<tr><td align="center" style="padding:0 6px 20px;font-family:${FONT};font-weight:700;font-size:28px;line-height:1.2;color:${b.fg};">${esc(personalise(c.band.heading, o.name))}</td></tr>` : ''}
        ${cards}
        ${bandImg ? `<tr><td style="padding:0 0 12px;">${bandImg}</td></tr>` : ''}
      </table>
    </td></tr>
    <tr><td bgcolor="${b.bg}" style="background:${b.bg};">${wave(site, 'bottom')}</td></tr>`;
  }

  const button = c.button && c.button.text.trim()
    ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:4px auto 22px;border-collapse:separate;"><tr>
        <td align="center" bgcolor="#E87721" style="background:#E87721;border:3px solid #000;border-radius:10px;box-shadow:6px 6px 0 #000;">
          <a href="${esc(safeHref(site, c.button.url))}" style="display:inline-block;padding:15px 34px;font-family:${DISPLAY};font-size:30px;line-height:1;letter-spacing:0.5px;text-transform:uppercase;color:#3B1500;text-decoration:none;">${esc(c.button.text)}</a>
        </td></tr></table>`
    : '';

  const pre = o.preheader?.trim()
    ? `<div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#fff;opacity:0;">${esc(o.preheader)}${'&#8204;&nbsp;'.repeat(60)}</div>`
    : '';
  const footer = `
    <p style="margin:0 0 8px;font-family:${FONT};font-size:13px;line-height:1.6;color:#555;">
      <a href="https://instagram.com/juiceitout1" style="color:#555;">Instagram</a> &nbsp;·&nbsp;
      <a href="https://web.facebook.com/profile.php?id=61572443378802" style="color:#555;">Facebook</a> &nbsp;·&nbsp;
      <a href="${esc(site)}" style="color:#555;">Website</a> &nbsp;·&nbsp;
      <a href="mailto:community@juiceitouthub.com" style="color:#555;">community@juiceitouthub.com</a>
    </p>
    <p style="margin:0;font-family:${FONT};font-size:12px;line-height:1.6;color:#777;">
      ${esc(o.reason ?? 'You’re getting this because you joined the Juice It Out list.')}
      ${o.unsubscribeUrl ? `<br /><a href="${esc(o.unsubscribeUrl)}" style="color:#777;">Unsubscribe</a>` : ''}
    </p>`;

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="x-apple-disable-message-reformatting" />
<meta name="color-scheme" content="light only" />
<title>${headline}</title>
<link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&amp;family=DM+Sans:ital,wght@0,400;0,700;1,700&amp;display=swap" rel="stylesheet" />
<style>
  body { margin:0; padding:0; background:#F4F1EA; }
  img { border:0; outline:none; text-decoration:none; }
  a { color:#6456CA; }
  @media (max-width: 520px) { .px { padding-left:16px !important; padding-right:16px !important; } }
</style>
</head>
<body style="margin:0;padding:0;background:#F4F1EA;">
${pre}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#F4F1EA" style="background:#F4F1EA;">
<tr><td align="center" style="padding:24px 10px;">
  <table role="presentation" width="${WIDTH}" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="width:100%;max-width:${WIDTH}px;background:#FFFFFF;border-radius:18px;overflow:hidden;">
    <tr><td class="px" style="padding:18px 22px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;">
        <tr><td bgcolor="${theme.bg}" align="center" style="background:${theme.bg};border-radius:16px 16px 0 0;padding:0 24px 26px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center"><tr>
            <td bgcolor="#FFFFFF" align="center" style="background:#FFFFFF;border-radius:0 0 18px 18px;padding:10px 18px 14px;">
              <a href="${esc(site)}"><img src="${esc(abs(site, '/email/logo.png'))}" width="74" alt="Juice It Out" style="display:block;width:74px;height:auto;" /></a>
            </td></tr></table>
          <div style="height:22px;line-height:22px;">&nbsp;</div>
          ${headlineHtml}
          ${sub}
          ${hero ? `<div style="height:22px;line-height:22px;">&nbsp;</div>${hero}` : ''}
        </td></tr>
        <tr><td bgcolor="${theme.bg}" style="background:${theme.bg};">${wave(site, 'bottom')}</td></tr>
      </table>
    </td></tr>
    <tr><td class="px" style="padding:24px 34px 8px;">
      ${greeting}
      ${bodyHtml(personalise(c.body, o.name), site, 'center')}
      ${c.extraHtml ?? ''}
    </td></tr>
    ${band}
    <tr><td class="px" align="center" style="padding:26px 34px 8px;">
      ${c.closing.trim() ? `<p style="margin:0 0 22px;font-family:${FONT};font-size:16px;line-height:1.6;color:#111;text-align:center;">${esc(personalise(c.closing, o.name)).replace(/\n/g, '<br />')}</p>` : ''}
      ${button}
      ${signoffHtml(c.signoff)}
    </td></tr>
    <tr><td align="center" style="padding:18px 30px 26px;border-top:1px solid #EEE;">${footer}</td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;
}

/** Plain-text version (some email apps and spam filters use it). */
export function renderText(c: EmailContent, o: RenderOptions): string {
  const strip = (md: string) => md.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)').replace(/[*_#>`]/g, '');
  const parts = [
    personalise(c.headline, o.name).toUpperCase(),
    c.subheadline,
    personalise(c.greeting, o.name),
    strip(personalise(c.body, o.name)),
    c.band ? [c.band.heading, ...c.band.points.filter((p) => p.trim()).map((p) => `- ${personalise(p, o.name)}`)].join('\n') : '',
    c.closing,
    c.button && c.button.text ? `${c.button.text}: ${safeHref(o.siteUrl, c.button.url)}` : '',
    c.signoff,
    o.unsubscribeUrl ? `Unsubscribe: ${o.unsubscribeUrl}` : '',
  ];
  return parts.map((p) => (p ?? '').trim()).filter(Boolean).join('\n\n');
}
