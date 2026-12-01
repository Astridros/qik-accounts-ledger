import { endOfDayIso, isLaterDay, startOfDayIso } from './date-range';

const ISO_WITH_OFFSET =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}[+-]\d{2}:\d{2}$/;

// Checked as instants, so the tests hold in any time zone the machine has.
describe('day bounds', () => {
  const day = new Date(2026, 10, 30, 15, 42);

  it('starts at the first millisecond of the local day, with its offset', () => {
    const from = startOfDayIso(day);

    expect(from).toMatch(ISO_WITH_OFFSET);
    expect(from.startsWith('2026-11-30T00:00:00.000')).toBe(true);
    expect(new Date(from).getTime()).toBe(
      new Date(2026, 10, 30, 0, 0, 0, 0).getTime(),
    );
  });

  it('ends at the last millisecond of the local day, so "to" is inclusive', () => {
    const to = endOfDayIso(day);

    expect(to).toMatch(ISO_WITH_OFFSET);
    expect(to.startsWith('2026-11-30T23:59:59.999')).toBe(true);
    expect(new Date(to).getTime()).toBe(
      new Date(2026, 11, 1, 0, 0, 0, 0).getTime() - 1,
    );
  });

  it('uses the offset of the local day itself', () => {
    const offset = -new Date(2026, 10, 30).getTimezoneOffset();
    const sign = offset >= 0 ? '+' : '-';
    const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
    const minutes = String(Math.abs(offset) % 60).padStart(2, '0');

    expect(startOfDayIso(day).endsWith(`${sign}${hours}:${minutes}`)).toBe(
      true,
    );
  });
});

describe('isLaterDay', () => {
  it('compares local days, not times', () => {
    expect(
      isLaterDay(new Date(2026, 10, 30, 0, 1), new Date(2026, 10, 30, 23, 59)),
    ).toBe(false);
    expect(
      isLaterDay(new Date(2026, 11, 1, 0, 0), new Date(2026, 10, 30, 23, 59)),
    ).toBe(true);
  });
});
