/** A habit's days are stored as one record each, in `checks`. */
import { addDays } from './dates';

export const checkId = (habitId, date) => `${habitId}_${date}`;

export function habitStats(checks, habitId, today) {
  const days = new Set(checks.filter((c) => c.checkinId === habitId && c.done).map((c) => c.date));
  let d = days.has(today) ? today : addDays(today, -1);
  let current = 0;
  while (days.has(d)) { current += 1; d = addDays(d, -1); }
  let best = 0;
  let run = 0;
  let previous = '';
  [...days].sort().forEach((day) => {
    run = previous && addDays(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  });
  return { days, current, best, total: days.size, month: [...days].filter((x) => x.slice(0, 7) === today.slice(0, 7)).length };
}

export function useChecks(store) {
  const isOn = (id, date) => store.checks.some((c) => c.checkinId === id && c.date === date && c.done);
  // `deletedAt` is cleared so that a day removed earlier can be ticked again.
  const write = (id, date, patch) => store.save('checks', { ...patch, id: checkId(id, date), checkinId: id, date, deletedAt: undefined });
  return { isOn, write, flip: (id, date) => write(id, date, { done: !isOn(id, date) }) };
}
