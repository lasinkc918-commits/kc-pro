import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatDateISO,
  getDayHours,
  getMonthGrid,
  getUpcomingEvents,
  getWeekDates,
} from './calendarLogic';
import { CalendarEvent } from '../types/workspace';

test('getMonthGrid generates a complete 42-day grid with accurate today highlight', () => {
  const grid = getMonthGrid(2026, 10, '2026-11-27'); // Nov 2026
  assert.equal(grid.length, 42);
  const novDays = grid.filter((c) => c.inCurrentMonth);
  assert.equal(novDays.length, 30);
  const todayCell = grid.find((c) => c.isToday);
  assert.equal(todayCell?.iso, '2026-11-27');
});

test('getWeekDates returns 7 consecutive days starting on Sunday', () => {
  const week = getWeekDates(new Date(2026, 10, 27), '2026-11-27');
  assert.equal(week.length, 7);
  assert.equal(week[0].date.getDay(), 0);
  assert.equal(week[6].date.getDay(), 6);
  assert.equal(formatDateISO(week[5].date), '2026-11-27');
});

test('getUpcomingEvents filters past dates and sorts chronologically', () => {
  const events: CalendarEvent[] = [
    {
      id: 'e1',
      ownerId: 'u1',
      title: 'Past Event',
      description: '',
      date: '2026-11-20',
      startTime: '09:00',
      endTime: '10:00',
      reminder: '',
      color: '#2563EB',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'e2',
      ownerId: 'u1',
      title: 'Afternoon Sync',
      description: '',
      date: '2026-11-27',
      startTime: '15:00',
      endTime: '16:00',
      reminder: '',
      color: '#2563EB',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'e3',
      ownerId: 'u1',
      title: 'Morning Standup',
      description: '',
      date: '2026-11-27',
      startTime: '09:00',
      endTime: '09:30',
      reminder: '',
      color: '#2563EB',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
  ];

  const upcoming = getUpcomingEvents(events, '2026-11-27');
  assert.equal(upcoming.length, 2);
  assert.equal(upcoming[0].id, 'e3');
  assert.equal(upcoming[1].id, 'e2');
});

test('getDayHours returns ordered hourly slots from 06:00 to 22:00', () => {
  const hours = getDayHours();
  assert.equal(hours[0], '06:00');
  assert.equal(hours[hours.length - 1], '22:00');
});
