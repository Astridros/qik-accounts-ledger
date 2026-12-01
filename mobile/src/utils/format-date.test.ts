import { formatDate, formatDateTime } from './format-date';

describe('formatDate', () => {
  it('shows the local day as dd/mm/yyyy', () => {
    expect(formatDate(new Date(2026, 0, 5, 23, 59))).toBe('05/01/2026');
    expect(formatDate(new Date(2026, 10, 30))).toBe('30/11/2026');
  });
});

describe('formatDateTime', () => {
  it('adds the local time as HH:mm', () => {
    expect(formatDateTime(new Date(2026, 10, 30, 19, 5))).toBe(
      '30/11/2026 19:05',
    );
    expect(formatDateTime(new Date(2026, 0, 1, 0, 0))).toBe('01/01/2026 00:00');
  });
});
