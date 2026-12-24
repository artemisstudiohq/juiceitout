import { describe, expect, it } from 'vitest';
import { afterShowing, canShow, readState } from '../src/lib/popup-limit';

const at = (day: number, h: number, m = 0) => new Date(2027, 0, day, h, m);

describe('yes check pop-up limit', () => {
  it('shows at most twice a day, hours apart, and starts again the next day', () => {
    let s = readState(null);
    expect(canShow(s, at(4, 9))).toBe(true);
    s = afterShowing(s, at(4, 9));
    expect(canShow(s, at(4, 9, 5))).toBe(false);
    expect(canShow(s, at(4, 13))).toBe(true);
    s = afterShowing(s, at(4, 13));
    expect(canShow(s, at(4, 20))).toBe(false);
    expect(canShow(s, at(5, 8))).toBe(true);
    expect(afterShowing(s, at(5, 8)).shown).toBe(1);
  });
  it('never shows after signing up, and survives bad stored data', () => {
    expect(canShow({ ...readState(null), done: true }, at(4, 9))).toBe(false);
    expect(canShow(readState('not json'), at(4, 9))).toBe(true);
  });
});
