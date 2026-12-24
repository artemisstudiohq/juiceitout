/**
 * How often the Yes Check pop-up may appear in one browser: at most twice a day,
 * a few hours apart, and never again after signing up. Kept in localStorage.
 */
export interface PopupState { day: string; shown: number; last: number; done: boolean }

export const MAX_PER_DAY = 2;
export const GAP_MS = 4 * 60 * 60 * 1000;

const dayOf = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export function readState(raw: string | null): PopupState {
  const empty = { day: '', shown: 0, last: 0, done: false };
  try {
    return { ...empty, ...(JSON.parse(raw ?? '{}') as Partial<PopupState>) };
  } catch {
    return empty;
  }
}

export function canShow(s: PopupState, now: Date): boolean {
  if (s.done) return false;
  if (s.day !== dayOf(now)) return true;
  return s.shown < MAX_PER_DAY && now.getTime() - s.last >= GAP_MS;
}

export const afterShowing = (s: PopupState, now: Date): PopupState => ({
  ...s, day: dayOf(now), shown: s.day === dayOf(now) ? s.shown + 1 : 1, last: now.getTime(),
});
