import { describe, expect, it } from 'vitest';
import { createHmac } from 'node:crypto';
import { verifyWebhookSignature, newReference } from '../src/lib/paystack';
import { parseCheckout } from '../src/lib/orders';
import { formatNaira } from '../src/lib/money';
import { renderMarkdown } from '../src/lib/markdown';

describe('paystack webhook signature', () => {
  const secret = 'sk_test_abc';
  const body = JSON.stringify({ event: 'charge.success', data: { reference: 'JIO-1' } });
  const sig = createHmac('sha512', secret).update(body).digest('hex');
  it('accepts a valid signature', async () => {
    expect(await verifyWebhookSignature(secret, body, sig)).toBe(true);
  });
  it('rejects tampered body, wrong key or missing header', async () => {
    expect(await verifyWebhookSignature(secret, body + ' ', sig)).toBe(false);
    expect(await verifyWebhookSignature('sk_test_other', body, sig)).toBe(false);
    expect(await verifyWebhookSignature(secret, body, null)).toBe(false);
  });
});

describe('checkout parsing', () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries(o)) f.set(k, v);
    return f;
  };
  const good = { name: 'Ada', email: 'ADA@Example.com', phone: '0801', address: '1 Road', city: 'Lagos', state: 'Lagos', quantity: '2' };
  it('accepts a complete order and normalises email', () => {
    const r = parseCheckout(form(good));
    expect(r.ok && r.value.email).toBe('ada@example.com');
    expect(r.ok && r.value.quantity).toBe(2);
  });
  it('rejects bad quantity and missing fields', () => {
    expect(parseCheckout(form({ ...good, quantity: '0' })).ok).toBe(false);
    expect(parseCheckout(form({ ...good, quantity: '99' })).ok).toBe(false);
    expect(parseCheckout(form({ ...good, email: 'nope' })).ok).toBe(false);
  });
});

describe('helpers', () => {
  it('formats kobo as naira', () => {
    expect(formatNaira(1500000)).toBe('₦15,000');
  });
  it('makes unique references', () => {
    expect(newReference()).not.toBe(newReference());
  });
  it('strips raw HTML and unsafe links from markdown', () => {
    const html = renderMarkdown('Hi <script>x()</script> [a](javascript:alert(1)) [b](https://ok.com)');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('javascript:');
    expect(html).toContain('https://ok.com');
  });
});
