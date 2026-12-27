import { describe, expect, it } from 'vitest';
import { renderEmail, renderText, firstName, type EmailContent } from '../src/lib/email/template';
import { parseCampaignForm } from '../src/lib/email/form';
import { PRESETS, orderReceivedEmail } from '../src/lib/email/presets';

const site = 'https://jio.example';
const base: EmailContent = {
  ...PRESETS.preorder.content,
  headline: 'Hello {name}',
  body: 'Hi <script>alert(1)</script> [link](javascript:alert(1)) and [ok](/blog)',
};

describe('email template', () => {
  it('personalises with the first name, or Juicer', () => {
    expect(firstName('Ada Lovelace')).toBe('Ada');
    expect(firstName('')).toBe('Juicer');
    const html = renderEmail(base, { siteUrl: site, name: 'Ada Lovelace' });
    expect(html).toContain('Hello Ada');
    expect(renderEmail(base, { siteUrl: site }).includes('Hello Juicer')).toBe(true);
  });
  it('strips scripts and unsafe links, and makes links absolute', () => {
    const html = renderEmail(base, { siteUrl: site });
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('href="https://jio.example/blog"');
    expect(html).toContain('src="https://jio.example/email/logo.png"');
  });
  it('escapes text fields', () => {
    const html = renderEmail({ ...base, headline: '<b>x</b>', closing: 'a < b' }, { siteUrl: site });
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('a &lt; b');
  });
  it('adds the unsubscribe link and preheader when given', () => {
    const html = renderEmail(base, { siteUrl: site, unsubscribeUrl: `${site}/unsubscribe?token=t1`, preheader: 'Peek' });
    expect(html).toContain('/unsubscribe?token=t1');
    expect(html).toContain('Peek');
    expect(renderText(base, { siteUrl: site, unsubscribeUrl: 'u' })).toContain('Unsubscribe: u');
  });
  it('renders every preset and the order email', () => {
    for (const p of Object.values(PRESETS)) expect(renderEmail(p.content, { siteUrl: site })).toContain('<!doctype html>');
    const m = orderReceivedEmail({
      reference: 'JIO-1', customer_name: 'Ada', shipping_address: '1 Road', shipping_city: 'Lekki', shipping_state: 'Lagos',
      total_kobo: 2850000, items: [{ product_name: 'JIO Ideas Journal', quantity: 1, unit_price_kobo: 2500000 }],
    });
    const html = renderEmail(m.content, { siteUrl: site, name: 'Ada' });
    expect(html).toContain('₦28,500');
    expect(html).toContain('1 Road, Lekki, Lagos');
  });
});

describe('campaign form', () => {
  const form = (o: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.append(k, v); return f; };
  it('reads fields, band points and button', () => {
    const r = parseCampaignForm(form({
      subject: ' Hi ', theme: 'lime', headline: 'H', image: 'journals', band_on: 'on', band_color: 'purple',
      band_points: 'one\n\n two \nthree', band_image: 'box', button_text: 'Go', button_url: '/products', audience: 'buyers',
    }));
    expect(r.subject).toBe('Hi');
    expect(r.audience).toBe('buyers');
    expect(r.content.theme).toBe('lime');
    expect(r.content.band?.points).toEqual(['one', 'two', 'three']);
    expect(r.content.button).toEqual({ text: 'Go', url: '/products' });
  });
  it('reads the people to leave out, ignoring repeats and junk', () => {
    const f = form({ subject: 'Hi' });
    for (const v of ['4', '9', '4', '-1', 'x', '']) f.append('exclude', v);
    expect(parseCampaignForm(f).exclude).toEqual([4, 9]);
    expect(parseCampaignForm(form({ subject: 'Hi' })).exclude).toEqual([]);
  });
  it('falls back on unknown values and unsafe links', () => {
    const r = parseCampaignForm(form({ theme: 'nope', image: 'x', audience: 'hackers', button_text: 'Go', button_url: 'javascript:alert(1)' }));
    expect(r.content.theme).toBe('orange');
    expect(r.content.image).toBe('none');
    expect(r.audience).toBe('all');
    expect(r.content.button?.url).toBe('/');
    expect(r.content.band).toBeNull();
  });
});
