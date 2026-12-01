function pad(value: number, length = 2): string {
  return String(value).padStart(length, '0');
}

/** The local wall time of a date with its own UTC offset, e.g. 2026-11-30T00:00:00.000-04:00. */
function toLocalIso(date: Date): string {
  // Taken from the date itself, so a day under daylight saving gets its own offset.
  const offset = -date.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const hours = pad(Math.floor(Math.abs(offset) / 60));
  const minutes = pad(Math.abs(offset) % 60);
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `.${pad(date.getMilliseconds(), 3)}${sign}${hours}:${minutes}`
  );
}

/** First instant of the local day of `day`. */
export function startOfDayIso(day: Date): string {
  return toLocalIso(
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, 0, 0, 0),
  );
}

/** Last millisecond of the local day of `day`; the backend treats `to` as inclusive. */
export function endOfDayIso(day: Date): string {
  return toLocalIso(
    new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999),
  );
}

/** True when the local day of `a` comes after the local day of `b`. */
export function isLaterDay(a: Date, b: Date): boolean {
  const dayOf = (date: Date) =>
    new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  return dayOf(a) > dayOf(b);
}
