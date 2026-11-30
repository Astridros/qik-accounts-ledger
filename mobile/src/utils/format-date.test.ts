import { formatDate } from './format-date';

describe('formatDate', () => {
  it('shows the local day as dd/mm/yyyy', () => {
    expect(formatDate(new Date(2026, 0, 5, 23, 59))).toBe('05/01/2026');
    expect(formatDate(new Date(2026, 10, 30))).toBe('30/11/2026');
  });
});
