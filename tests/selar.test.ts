import { describe, expect, it } from 'vitest';
import { matchProduct, nairaToKobo, parseSelarSale } from '../src/lib/selar';

describe('selar sales', () => {
  it('reads naira amounts', () => {
    expect(nairaToKobo('₦25,000.00')).toBe(2500000);
    expect(nairaToKobo('NGN 3500')).toBe(350000);
    expect(nairaToKobo('free')).toBe(0);
  });
  it('maps common Zapier field names', () => {
    const s = parseSelarSale({ transaction_id: 'ab 12/x', buyer_email: 'Ada@Example.com', buyer_name: 'Ada', product_name: 'JIO- Ideas Journal', qty: '2', total: '50,000' });
    expect(s).toMatchObject({ reference: 'SELAR-ab12x', email: 'ada@example.com', name: 'Ada', quantity: 2, totalKobo: 5000000 });
  });
  it('rejects sales without an order id or email', () => {
    expect(parseSelarSale({ email: 'a@b.co' })).toBeNull();
    expect(parseSelarSale({ order_id: '1', email: 'nope' })).toBeNull();
  });
  it('falls back to quantity 1', () => {
    expect(parseSelarSale({ order_id: '1', email: 'a@b.co', quantity: '-3' })?.quantity).toBe(1);
  });
  it('matches only Juice It Out products', () => {
    const rows = [{ slug: 'ideas-journal', name: 'JIO Ideas Journal' }, { slug: 'pocket-buddy', name: 'JIO Pocket Buddy' }];
    expect(matchProduct('Juice It Out – Ideas Journal (Hardcover)', rows)?.slug).toBe('ideas-journal');
    expect(matchProduct('JIO POCKET BUDDY', rows)?.slug).toBe('pocket-buddy');
    expect(matchProduct('pocket-buddy', rows)?.slug).toBe('pocket-buddy');
    expect(matchProduct('Halftone Brush Pack', rows)).toBeNull();
    expect(matchProduct('', rows)).toBeNull();
  });
});
