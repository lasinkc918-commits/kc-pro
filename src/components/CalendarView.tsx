import React, { useMemo, useState } from 'react';
import { Bell, ChevronLeft, ChevronRight, Clock, Plus, Trash2, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CalendarEvent } from '../types/workspace';
import {
  formatDateISO,
  getDayHours,
  getMonthGrid,
  getTodayISO,
  getUpcomingEvents,
  getWeekDates,
} from '../utils/calendarLogic';

type CalendarMode = 'month' | 'week' | 'day';

const EVENT_COLORS = ['#2563EB', '#059669', '#D97706', '#E11D48', '#4F46E5', '#475569'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarView() {
  const { events, createEvent, updateEvent, deleteEvent } = useWorkspace();

  const todayISO = getTodayISO();
  const [viewMode, setViewMode] = useState<CalendarMode>('month');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(todayISO);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [description, setDescription] = useState('');
  const [reminder, setReminder] = useState('');
  const [color, setColor] = useState(EVENT_COLORS[0]);

  const monthCells = useMemo(
    () => getMonthGrid(anchorDate.getFullYear(), anchorDate.getMonth(), todayISO),
    [anchorDate, todayISO]
  );

  const weekCells = useMemo(() => getWeekDates(anchorDate, todayISO), [anchorDate, todayISO]);
  const dayHours = useMemo(() => getDayHours(), []);
  const anchorISO = formatDateISO(anchorDate);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((ev) => {
      const list = map.get(ev.date) || [];
      list.push(ev);
      map.set(ev.date, list);
    });
    map.forEach((list) => list.sort((a, b) => a.startTime.localeCompare(b.startTime)));
    return map;
  }, [events]);

  const upcoming = useMemo(() => getUpcomingEvents(events, todayISO, 10), [events, todayISO]);

  const navigateRange = (delta: number) => {
    setAnchorDate((prev) => {
      if (viewMode === 'month') return new Date(prev.getFullYear(), prev.getMonth() + delta, 1);
      if (viewMode === 'week') return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta * 7);
      return new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + delta);
    });
  };

  const openCreateModal = (initialDate = anchorISO, initialStart = '09:00') => {
    setEditingEvent(null);
    setTitle('');
    setDate(initialDate);
    setStartTime(initialStart);
    const startH = Number(initialStart.split(':')[0] || 9);
    setEndTime(`${String(Math.min(23, startH + 1)).padStart(2, '0')}:00`);
    setDescription('');
    setReminder('15 minutes before');
    setColor(EVENT_COLORS[0]);
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDate(ev.date);
    setStartTime(ev.startTime);
    setEndTime(ev.endTime);
    setDescription(ev.description);
    setReminder(ev.reminder);
    setColor(ev.color);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !date) return;
    if (editingEvent) {
      await updateEvent(editingEvent.id, {
        title: title.trim(),
        date,
        startTime,
        endTime,
        description,
        reminder,
        color,
      });
    } else {
      await createEvent({
        title: title.trim(),
        date,
        startTime,
        endTime,
        description,
        reminder,
        color,
      });
    }
    setModalOpen(false);
  };

  const handleDelete = async () => {
    if (!editingEvent) return;
    await deleteEvent(editingEvent.id);
    setModalOpen(false);
  };

  const headerLabel = useMemo(() => {
    if (viewMode === 'month') {
      return anchorDate.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }
    if (viewMode === 'week') {
      const first = weekCells[0].date;
      const last = weekCells[6].date;
      return `${first.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${last.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
    }
    return anchorDate.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  }, [anchorDate, viewMode, weekCells]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col xl:flex-row gap-6">
      {/* Main Calendar Canvas */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Top Controls */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setAnchorDate(new Date())}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Today
            </button>
            <div className="inline-flex items-center">
              <button
                type="button"
                onClick={() => navigateRange(-1)}
                aria-label="Previous period"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateRange(1)}
                aria-label="Next period"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 ml-1">
              {headerLabel}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              {(['day', 'week', 'month'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setViewMode(m)}
                  className={`px-3 py-1.5 rounded-md font-medium capitalize transition-colors cursor-pointer ${
                    viewMode === m
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openCreateModal(anchorISO)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Event
            </button>
          </div>
        </div>

        {/* Monthly Grid */}
        {viewMode === 'month' && (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70">
              {WEEKDAYS.map((day) => (
                <div
                  key={day}
                  className="py-2.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400"
                >
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {monthCells.map((cell) => {
                const dayEvents = eventsByDate.get(cell.iso) || [];
                return (
                  <div
                    key={cell.iso}
                    onClick={() => openCreateModal(cell.iso)}
                    className={`min-h-[104px] p-2 border-b border-r border-slate-100 dark:border-slate-800/80 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer ${
                      !cell.inCurrentMonth ? 'bg-slate-50/50 dark:bg-slate-950/30 text-slate-400' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span
                        className={`text-xs font-medium w-6 h-6 flex items-center justify-center rounded-full tabular-nums ${
                          cell.isToday
                            ? 'bg-[var(--accent-primary)] text-white'
                            : cell.inCurrentMonth
                            ? 'text-slate-700 dark:text-slate-200'
                            : 'text-slate-400 dark:text-slate-600'
                        }`}
                      >
                        {cell.date.getDate()}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(ev);
                          }}
                          style={{ backgroundColor: ev.color }}
                          className="w-full text-left px-1.5 py-0.5 rounded text-[11px] font-medium text-white truncate block cursor-pointer hover:opacity-90"
                        >
                          {ev.startTime} {ev.title}
                        </button>
                      ))}
                      {dayEvents.length > 3 && (
                        <p className="text-[10px] text-slate-500 pl-1">+{dayEvents.length - 3} more</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Weekly Grid */}
        {viewMode === 'week' && (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
            <div className="min-w-[680px] grid grid-cols-7 divide-x divide-slate-200 dark:divide-slate-800">
              {weekCells.map((day) => {
                const dayEvents = eventsByDate.get(day.iso) || [];
                return (
                  <div key={day.iso} className="min-h-[460px] flex flex-col">
                    <div
                      className={`p-3 border-b border-slate-200 dark:border-slate-800 text-center ${
                        day.isToday ? 'bg-[var(--accent-soft)]' : 'bg-slate-50 dark:bg-slate-900/50'
                      }`}
                    >
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {WEEKDAYS[day.date.getDay()]}
                      </p>
                      <p
                        className={`font-display text-lg font-semibold tabular-nums ${
                          day.isToday ? 'text-[var(--accent-strong)]' : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {day.date.getDate()}
                      </p>
                    </div>
                    <div
                      onClick={() => openCreateModal(day.iso)}
                      className="flex-1 p-2 space-y-2 cursor-pointer hover:bg-slate-50/50 dark:hover:bg-slate-800/30"
                    >
                      {dayEvents.map((ev) => (
                        <button
                          key={ev.id}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(ev);
                          }}
                          style={{ backgroundColor: ev.color }}
                          className="w-full text-left p-2 rounded-lg text-white space-y-0.5 cursor-pointer hover:opacity-95"
                        >
                          <p className="text-xs font-semibold truncate">{ev.title}</p>
                          <p className="text-[11px] opacity-90 tabular-nums">
                            {ev.startTime} – {ev.endTime}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Daily Schedule View */}
        {viewMode === 'day' && (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
            {dayHours.map((hourLabel) => {
              const hourPrefix = hourLabel.slice(0, 2);
              const hourEvents = (eventsByDate.get(anchorISO) || []).filter((ev) =>
                ev.startTime.startsWith(hourPrefix)
              );
              return (
                <div
                  key={hourLabel}
                  onClick={() => openCreateModal(anchorISO, hourLabel)}
                  className="flex items-stretch min-h-[56px] hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer"
                >
                  <div className="w-20 shrink-0 py-3 px-3 text-xs font-mono-tabular text-slate-400 border-r border-slate-100 dark:border-slate-800">
                    {hourLabel}
                  </div>
                  <div className="flex-1 p-2 flex flex-wrap gap-2 items-center">
                    {hourEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditModal(ev);
                        }}
                        style={{ backgroundColor: ev.color }}
                        className="px-3 py-1.5 rounded-lg text-xs text-white text-left cursor-pointer hover:opacity-95"
                      >
                        <span className="font-semibold">{ev.title}</span>{' '}
                        <span className="opacity-90 tabular-nums">
                          ({ev.startTime} – {ev.endTime})
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upcoming Events Panel */}
      <aside className="w-full xl:w-80 shrink-0 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 self-start">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
          Upcoming Events
        </h3>
        {upcoming.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No upcoming events scheduled. Click any date or "Add Event" to plan your schedule.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {upcoming.map((ev) => (
              <li key={ev.id} className="py-3 first:pt-0 last:pb-0">
                <button
                  type="button"
                  onClick={() => openEditModal(ev)}
                  className="w-full text-left group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: ev.color }}
                    />
                    <span className="text-sm font-medium text-slate-900 dark:text-slate-100 group-hover:text-[var(--accent-primary)] truncate">
                      {ev.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
                    <span>{ev.date}</span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {ev.startTime} – {ev.endTime}
                    </span>
                  </div>
                  {ev.reminder && (
                    <p className="text-[11px] text-slate-400 mt-1 inline-flex items-center gap-1">
                      <Bell className="w-3 h-3" />
                      {ev.reminder}
                    </p>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </aside>

      {/* Event Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label={editingEvent ? 'Edit event' : 'Add event'}
            onSubmit={handleSave}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                {editingEvent ? 'Edit Event' : 'Add Event'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
              <span>Event title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Weekly Design Review"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="col-span-3 sm:col-span-1 block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Date *</span>
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Start</span>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>End</span>
                <input
                  type="time"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
              <span>Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Meeting agenda, location, or notes..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Reminder</span>
                <select
                  value={reminder}
                  onChange={(e) => setReminder(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">No reminder</option>
                  <option value="At time of event">At time of event</option>
                  <option value="15 minutes before">15 minutes before</option>
                  <option value="30 minutes before">30 minutes before</option>
                  <option value="1 hour before">1 hour before</option>
                  <option value="1 day before">1 day before</option>
                </select>
              </label>
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-slate-600 dark:text-slate-300">Color</span>
                <div className="flex items-center gap-2">
                  {EVENT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColor(c)}
                      aria-label={`Event color ${c}`}
                      style={{ backgroundColor: c }}
                      className={`w-5 h-5 rounded-full cursor-pointer ${
                        color === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {editingEvent ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  {editingEvent ? 'Save Event' : 'Add Event'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
