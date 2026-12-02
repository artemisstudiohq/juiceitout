import { describe, expect, it } from 'vitest';
import { DUMMY_HASH, hashPassword, passwordProblem, safeEqual, verifyPassword } from '../src/lib/auth';
import { csvCell, fromLocalInput, safeNext, slugify, toLocalInput } from '../src/lib/admin';

describe('admin passwords', () => {
  it('verifies the right password and rejects others', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('correct horse batterY', h)).toBe(false);
  });
  it('salts each hash', async () => {
    expect(await hashPassword('same password')).not.toBe(await hashPassword('same password'));
  });
  it('rejects missing, malformed and dummy hashes', async () => {
    expect(await verifyPassword('x', null)).toBe(false);
    expect(await verifyPassword('x', 'plain')).toBe(false);
    expect(await verifyPassword('x', 'pbkdf2$999999999$AAAA$AAAA')).toBe(false);
    expect(await verifyPassword('', DUMMY_HASH)).toBe(false);
  });
  it('enforces a minimum length', () => {
    expect(passwordProblem('short')).toMatch(/10/);
    expect(passwordProblem('long enough pw')).toBeNull();
  });
  it('compares setup keys exactly', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('admin helpers', () => {
  it('only redirects back into the dashboard', () => {
    expect(safeNext('/admin/orders?status=paid')).toBe('/admin/orders?status=paid');
    expect(safeNext('https://evil.example')).toBe('/admin');
    expect(safeNext('//evil.example')).toBe('/admin');
    expect(safeNext('/administrator')).toBe('/admin');
    expect(safeNext(null)).toBe('/admin');
  });
  it('makes web addresses from titles', () => {
    expect(slugify('How to Turn a Spark Into a Plan!')).toBe('how-to-turn-a-spark-into-a-plan');
    expect(slugify('  Café — Ideas & More ')).toBe('cafe-ideas-more');
  });
  it('converts Lagos local times to UTC and back', () => {
    expect(fromLocalInput('2030-01-01T09:00')).toBe('2030-01-01T08:00:00.000Z');
    expect(toLocalInput('2030-01-01T08:00:00.000Z')).toBe('2030-01-01T09:00');
    expect(fromLocalInput('')).toBeNull();
    expect(fromLocalInput('not a date')).toBeNull();
  });
  it('escapes CSV cells and blocks spreadsheet formulas', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a, "b"')).toBe('"a, ""b"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(null)).toBe('');
  });
});
