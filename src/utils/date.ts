import type { DateKey } from '../types/models';

export const MIN_YEAR = 1970;
export const MAX_YEAR = 2099;

export const WEEKDAY_HEADERS = [
  { zh: '一', en: 'Mon' },
  { zh: '二', en: 'Tue' },
  { zh: '三', en: 'Wed' },
  { zh: '四', en: 'Thu' },
  { zh: '五', en: 'Fri' },
  { zh: '六', en: 'Sat' },
  { zh: '日', en: 'Sun' },
] as const;

const MONTH_EN_NAMES = [
  'JANUARY',
  'FEBRUARY',
  'MARCH',
  'APRIL',
  'MAY',
  'JUNE',
  'JULY',
  'AUGUST',
  'SEPTEMBER',
  'OCTOBER',
  'NOVEMBER',
  'DECEMBER',
] as const;

export interface CalendarCell {
  dateKey: DateKey;
  year: number;
  month: number; // 1-12
  day: number; // 1-31
  isCurrentMonth: boolean;
  isToday: boolean;
  isOutOfRange: boolean;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateKey(year: number, month: number, day: number): DateKey {
  return `${String(year).padStart(4, '0')}-${pad2(month)}-${pad2(day)}`;
}

export function parseDateKey(dateKey: DateKey): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey);
  if (!match) {
    throw new Error(`Invalid DateKey: ${dateKey}`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
  };
}

export function isValidDateKey(value: unknown): value is DateKey {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_YEAR || year > MAX_YEAR || month < 1 || month > 12) return false;
  const maxDay = getDaysInMonth(year, month);
  return day >= 1 && day <= maxDay;
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getTodayDateKey(now: Date = new Date()): DateKey {
  return formatDateKey(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function getMonthPrefix(year: number, month: number): string {
  return `${String(year).padStart(4, '0')}-${pad2(month)}`;
}

export function getMonthNameEn(month: number): string {
  return MONTH_EN_NAMES[Math.max(1, Math.min(12, month)) - 1];
}

export function clampYear(year: number): number {
  return Math.max(MIN_YEAR, Math.min(MAX_YEAR, year));
}

export function shiftMonth(
  year: number,
  month: number,
  delta: number
): { year: number; month: number; clamped: boolean } {
  const totalMonths = year * 12 + (month - 1) + delta;
  const minTotal = MIN_YEAR * 12;
  const maxTotal = MAX_YEAR * 12 + 11;
  const clampedTotal = Math.max(minTotal, Math.min(maxTotal, totalMonths));
  return {
    year: Math.floor(clampedTotal / 12),
    month: (clampedTotal % 12) + 1,
    clamped: clampedTotal !== totalMonths,
  };
}

export function shiftDateKey(dateKey: DateKey, deltaDays: number): DateKey {
  const { year, month, day } = parseDateKey(dateKey);
  const d = new Date(year, month - 1, day + deltaDays);
  const nextYear = d.getFullYear();
  if (nextYear < MIN_YEAR) {
    return formatDateKey(MIN_YEAR, 1, 1);
  }
  if (nextYear > MAX_YEAR) {
    return formatDateKey(MAX_YEAR, 12, 31);
  }
  return formatDateKey(nextYear, d.getMonth() + 1, d.getDate());
}

/**
 * Generates a Monday-first calendar grid (35 or 42 cells) with leading/trailing overflow dates.
 */
export function getMonthGrid(
  year: number,
  month: number,
  todayKey: DateKey = getTodayDateKey()
): CalendarCell[] {
  const firstDayOfWeek = new Date(year, month - 1, 1).getDay(); // 0=Sun..6=Sat
  const leadingCount = (firstDayOfWeek + 6) % 7; // Convert to Mon=0..Sun=6
  const daysInCurrent = getDaysInMonth(year, month);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const daysInPrev = getDaysInMonth(prevYear, prevMonth);

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const cells: CalendarCell[] = [];

  for (let i = leadingCount - 1; i >= 0; i--) {
    const day = daysInPrev - i;
    const dateKey = formatDateKey(prevYear, prevMonth, day);
    cells.push({
      dateKey,
      year: prevYear,
      month: prevMonth,
      day,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
      isOutOfRange: prevYear < MIN_YEAR || prevYear > MAX_YEAR,
    });
  }

  for (let day = 1; day <= daysInCurrent; day++) {
    const dateKey = formatDateKey(year, month, day);
    cells.push({
      dateKey,
      year,
      month,
      day,
      isCurrentMonth: true,
      isToday: dateKey === todayKey,
      isOutOfRange: year < MIN_YEAR || year > MAX_YEAR,
    });
  }

  const totalCells = cells.length <= 35 ? 35 : 42;
  const trailingCount = totalCells - cells.length;
  for (let day = 1; day <= trailingCount; day++) {
    const dateKey = formatDateKey(nextYear, nextMonth, day);
    cells.push({
      dateKey,
      year: nextYear,
      month: nextMonth,
      day,
      isCurrentMonth: false,
      isToday: dateKey === todayKey,
      isOutOfRange: nextYear < MIN_YEAR || nextYear > MAX_YEAR,
    });
  }

  return cells;
}

export function getDefaultRoutinePlan(now: Date = new Date()): 'weekday' | 'weekend' {
  const day = now.getDay(); // 0=Sun, 6=Sat
  return day === 0 || day === 6 ? 'weekend' : 'weekday';
}

export function formatShortDateLabel(dateKey: DateKey): string {
  const { month, day } = parseDateKey(dateKey);
  return `${month}/${day}`;
}

export function formatFullDateZh(dateKey: DateKey): string {
  const { year, month, day } = parseDateKey(dateKey);
  const weekdayIndex = (new Date(year, month - 1, day).getDay() + 6) % 7;
  const weekdayZh = WEEKDAY_HEADERS[weekdayIndex].zh;
  return `${year}年${month}月${day}日 周${weekdayZh}`;
}
