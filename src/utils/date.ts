import type { StatsPeriod } from '../types/finance';

export const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const INDONESIAN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toMonthStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  return `${year}-${month}`;
}

export function toDateStr(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}-${month}-${day}`;
}

export function parseDateStr(dateStr: string): Date {
  const parts = dateStr.split('-').map((part) => Number.parseInt(part, 10));
  const year = parts[0] || new Date().getFullYear();
  const month = (parts[1] || 1) - 1;
  const day = parts[2] || 1;
  return new Date(year, month, day, 12, 0, 0, 0);
}

export function shiftMonth(monthStr: string, deltaMonths: number): string {
  const [yearStr, monthPartStr] = monthStr.split('-');
  const year = Number.parseInt(yearStr ?? '', 10) || new Date().getFullYear();
  const monthIndex = (Number.parseInt(monthPartStr ?? '', 10) || 1) - 1;
  const target = new Date(year, monthIndex + deltaMonths, 1);
  return toMonthStr(target);
}

export function formatMonthYear(monthStr: string): string {
  const [yearStr, monthPartStr] = monthStr.split('-');
  const year = Number.parseInt(yearStr ?? '', 10);
  const monthIndex = (Number.parseInt(monthPartStr ?? '', 10) || 1) - 1;
  const monthName = INDONESIAN_MONTHS[monthIndex] ?? INDONESIAN_MONTHS[0];
  return `${monthName} ${year}`;
}

export function formatFullDate(dateStr: string): string {
  const date = parseDateStr(dateStr);
  const dayName = INDONESIAN_DAYS[date.getDay()];
  const day = date.getDate();
  const monthName = INDONESIAN_MONTHS[date.getMonth()];
  const year = date.getFullYear();
  return `${dayName}, ${day} ${monthName} ${year}`;
}

export interface DateSectionHeaderInfo {
  dayNumber: string;
  weekdayName: string;
  monthYearLabel: string;
  isToday: boolean;
}

export function formatDateSectionHeader(dateStr: string): DateSectionHeaderInfo {
  const date = parseDateStr(dateStr);
  const todayStr = toDateStr(new Date());
  const dayNumber = pad2(date.getDate());
  const weekdayName = INDONESIAN_DAYS[date.getDay()] ?? '';
  const monthShort = INDONESIAN_MONTHS_SHORT[date.getMonth()] ?? '';
  const year = date.getFullYear();

  return {
    dayNumber,
    weekdayName,
    monthYearLabel: `${monthShort} ${year}`,
    isToday: dateStr === todayStr,
  };
}

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function combineDateStrAndTime(
  dateStr: string,
  referenceTimestamp?: number
): number {
  const date = parseDateStr(dateStr);
  const ref = referenceTimestamp ? new Date(referenceTimestamp) : new Date();
  date.setHours(ref.getHours(), ref.getMinutes(), ref.getSeconds(), 0);
  return date.getTime();
}

export function getCalendarGridDays(
  monthStr: string
): Array<{ dateStr: string; day: number; isCurrentMonth: boolean }> {
  const [yearStr, monthPartStr] = monthStr.split('-');
  const year = Number.parseInt(yearStr ?? '', 10) || new Date().getFullYear();
  const monthIndex = (Number.parseInt(monthPartStr ?? '', 10) || 1) - 1;

  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const startWeekday = firstDayOfMonth.getDay(); // 0 = Minggu
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: Array<{ dateStr: string; day: number; isCurrentMonth: boolean }> = [];

  // Leading days from previous month
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();
  for (let i = startWeekday - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(year, monthIndex - 1, day);
    cells.push({ dateStr: toDateStr(d), day, isCurrentMonth: false });
  }

  // Current month days
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({ dateStr: toDateStr(d), day, isCurrentMonth: true });
  }

  // Trailing days to complete last week row
  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const needed = 7 - remainder;
    for (let day = 1; day <= needed; day++) {
      const d = new Date(year, monthIndex + 1, day);
      cells.push({ dateStr: toDateStr(d), day, isCurrentMonth: false });
    }
  }

  return cells;
}

export function getStatsPeriodRange(
  period: StatsPeriod,
  anchorDateStr: string
): {
  startDateStr: string;
  endDateStr: string;
  label: string;
} {
  const anchor = parseDateStr(anchorDateStr);

  if (period === 'daily') {
    const dayName = INDONESIAN_DAYS[anchor.getDay()] ?? '';
    const monthShort = INDONESIAN_MONTHS_SHORT[anchor.getMonth()] ?? '';
    return {
      startDateStr: anchorDateStr,
      endDateStr: anchorDateStr,
      label: `${dayName.slice(0, 3)}, ${anchor.getDate()} ${monthShort} ${anchor.getFullYear()}`,
    };
  }

  if (period === 'weekly') {
    const weekday = anchor.getDay();
    const diffToMonday = weekday === 0 ? -6 : 1 - weekday;
    const monday = new Date(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate() + diffToMonday
    );
    const sunday = new Date(
      monday.getFullYear(),
      monday.getMonth(),
      monday.getDate() + 6
    );

    const startDateStr = toDateStr(monday);
    const endDateStr = toDateStr(sunday);

    const mShortStart = INDONESIAN_MONTHS_SHORT[monday.getMonth()] ?? '';
    const mShortEnd = INDONESIAN_MONTHS_SHORT[sunday.getMonth()] ?? '';

    let label: string;
    if (monday.getFullYear() !== sunday.getFullYear()) {
      label = `${monday.getDate()} ${mShortStart} ${monday.getFullYear()} – ${sunday.getDate()} ${mShortEnd} ${sunday.getFullYear()}`;
    } else if (monday.getMonth() !== sunday.getMonth()) {
      label = `${monday.getDate()} ${mShortStart} – ${sunday.getDate()} ${mShortEnd} ${sunday.getFullYear()}`;
    } else {
      label = `${monday.getDate()} – ${sunday.getDate()} ${mShortEnd} ${sunday.getFullYear()}`;
    }

    return { startDateStr, endDateStr, label };
  }

  if (period === 'yearly') {
    const year = anchor.getFullYear();
    return {
      startDateStr: `${year}-01-01`,
      endDateStr: `${year}-12-31`,
      label: `Tahun ${year}`,
    };
  }

  // monthly
  const year = anchor.getFullYear();
  const monthIdx = anchor.getMonth();
  const lastDay = new Date(year, monthIdx + 1, 0).getDate();
  const monthStr = toMonthStr(anchor);
  return {
    startDateStr: `${monthStr}-01`,
    endDateStr: `${monthStr}-${pad2(lastDay)}`,
    label: formatMonthYear(monthStr),
  };
}

export function shiftStatsAnchorDate(
  period: StatsPeriod,
  anchorDateStr: string,
  delta: number
): string {
  const anchor = parseDateStr(anchorDateStr);

  if (period === 'daily') {
    return toDateStr(
      new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() + delta)
    );
  }
  if (period === 'weekly') {
    return toDateStr(
      new Date(
        anchor.getFullYear(),
        anchor.getMonth(),
        anchor.getDate() + delta * 7
      )
    );
  }
  if (period === 'yearly') {
    return toDateStr(
      new Date(anchor.getFullYear() + delta, anchor.getMonth(), 1)
    );
  }

  // monthly
  const nextMonth = shiftMonth(toMonthStr(anchor), delta);
  return `${nextMonth}-01`;
}
