import { CalendarEvent } from '../types/workspace';

export function formatDateISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export interface MonthDayCell {
  iso: string;
  date: Date;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function getMonthGrid(year: number, monthIndex: number, todayISO: string = getTodayISO()): MonthDayCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstOfMonth.getDay(); // 0 = Sun
  const gridStart = new Date(year, monthIndex, 1 - startDayOfWeek);
  const cells: MonthDayCell[] = [];

  for (let i = 0; i < 42; i++) {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    const iso = formatDateISO(d);
    cells.push({
      iso,
      date: d,
      inCurrentMonth: d.getMonth() === monthIndex,
      isToday: iso === todayISO,
    });
  }
  return cells;
}

export function getWeekDates(anchorDate: Date, todayISO: string = getTodayISO()): MonthDayCell[] {
  const startOfWeek = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() - anchorDate.getDay()
  );
  const days: MonthDayCell[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startOfWeek.getFullYear(), startOfWeek.getMonth(), startOfWeek.getDate() + i);
    const iso = formatDateISO(d);
    days.push({
      iso,
      date: d,
      inCurrentMonth: true,
      isToday: iso === todayISO,
    });
  }
  return days;
}

export function getUpcomingEvents(events: CalendarEvent[], fromISO: string = getTodayISO(), limit = 10): CalendarEvent[] {
  return [...events]
    .filter((ev) => ev.date >= fromISO)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return (a.startTime || '00:00').localeCompare(b.startTime || '00:00');
    })
    .slice(0, limit);
}

export function getDayHours(): string[] {
  const hours: string[] = [];
  for (let h = 6; h <= 22; h++) {
    hours.push(`${String(h).padStart(2, '0')}:00`);
  }
  return hours;
}
