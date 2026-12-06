import { describe, expect, it } from 'vitest';
import {
  MAX_YEAR,
  MIN_YEAR,
  formatDateKey,
  getDaysInMonth,
  getMonthGrid,
  isValidDateKey,
  shiftDateKey,
  shiftMonth,
} from './date';

describe('date utilities', () => {
  it('handles leap year and non-leap year February correctly', () => {
    expect(getDaysInMonth(2024, 2)).toBe(29);
    expect(getDaysInMonth(2026, 2)).toBe(28);
    expect(isValidDateKey('2024-02-29')).toBe(true);
    expect(isValidDateKey('2026-02-29')).toBe(false);
    expect(shiftDateKey('2024-02-28', 1)).toBe('2024-02-29');
    expect(shiftDateKey('2024-02-29', 1)).toBe('2024-03-01');
    expect(shiftDateKey('2026-02-28', 1)).toBe('2026-03-01');
  });

  it('handles cross-year and month-end transitions accurately', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1, clamped: false });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12, clamped: false });
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2027-01-01', -1)).toBe('2026-12-31');
    expect(shiftDateKey('2026-04-30', 1)).toBe('2026-05-01');
    expect(shiftDateKey('2026-05-31', 1)).toBe('2026-06-01');
  });

  it('clamps year range to 1970-2099', () => {
    expect(shiftMonth(MIN_YEAR, 1, -1)).toEqual({ year: MIN_YEAR, month: 1, clamped: true });
    expect(shiftMonth(MAX_YEAR, 12, 1)).toEqual({ year: MAX_YEAR, month: 12, clamped: true });
    expect(shiftDateKey('1970-01-01', -1)).toBe('1970-01-01');
    expect(shiftDateKey('2099-12-31', 1)).toBe('2099-12-31');
    expect(isValidDateKey('1969-12-31')).toBe(false);
    expect(isValidDateKey('2100-01-01')).toBe(false);
  });

  it('builds Monday-first grid with leading and trailing overflow dates', () => {
    // 2026-05-01 is Friday (index 4 in Mon-Sun) -> 4 leading days from April
    const grid = getMonthGrid(2026, 5, formatDateKey(2026, 5, 9));
    expect(grid.length).toBe(35);
    expect(grid[0].dateKey).toBe('2026-04-27');
    expect(grid[0].isCurrentMonth).toBe(false);
    expect(grid[4].dateKey).toBe('2026-05-01');
    expect(grid[4].isCurrentMonth).toBe(true);
    expect(grid[12].dateKey).toBe('2026-05-09');
    expect(grid[12].isToday).toBe(true);
    expect(grid[grid.length - 1].dateKey).toBe('2026-05-31');
  });
});
