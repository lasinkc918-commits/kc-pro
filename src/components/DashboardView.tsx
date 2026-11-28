import React from 'react';
import {
  ArrowRight,
  Bell,
  Calendar,
  Check,
  CheckSquare,
  FileSpreadsheet,
  FileText,
  ListChecks,
  Pin,
  Plus,
  StickyNote,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { NavSection } from '../types/workspace';
import { getTodayISO, getUpcomingEvents } from '../utils/calendarLogic';
import { getTranslations } from '../utils/i18n';
import { formatRelativeTime } from '../utils/workspaceLogic';

interface DashboardViewProps {
  onNavigate: (section: NavSection, itemId?: string) => void;
  onQuickCreateDoc: () => void;
  onQuickCreateSheet: () => void;
}

export function DashboardView({
  onNavigate,
  onQuickCreateDoc,
  onQuickCreateSheet,
}: DashboardViewProps) {
  const { profile, user } = useAuth();
  const {
    documents,
    spreadsheets,
    tasks,
    events,
    notes,
    checklists,
    toggleTaskCompleted,
    dataLoading,
  } = useWorkspace();

  const t = getTranslations(profile?.language || 'en');
  const todayISO = getTodayISO();
  const hour = new Date().getHours();
  const greeting =
    hour < 12
      ? t.dashboard.goodMorning
      : hour < 18
      ? t.dashboard.goodAfternoon
      : t.dashboard.goodEvening;
  const firstName = (profile?.displayName || user?.displayName || 'there').split(' ')[0];
  const formattedToday = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });

  const activeTasks = tasks.filter((item) => !item.trashed);
  const todaysTasks = activeTasks
    .filter((item) => item.dueDate === todayISO || (!item.completed && !item.dueDate))
    .slice(0, 6);
  const upcomingEvents = getUpcomingEvents(events, todayISO, 5);
  const recentDocs = documents
    .filter((d) => !d.trashed)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, 5);
  const recentSheets = spreadsheets
    .filter((s) => !s.trashed)
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, 5);
  const activeNotes = notes
    .filter((n) => !n.trashed && !n.archived)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAtMs - a.updatedAtMs)
    .slice(0, 4);
  const upcomingReminders = activeTasks
    .filter((item) => !item.completed && item.reminder)
    .sort((a, b) => a.reminder.localeCompare(b.reminder))
    .slice(0, 4);

  const openTaskCount = activeTasks.filter((item) => !item.completed).length;

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      {/* Greeting & Personal Overview Strip */}
      <section className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
            {formattedToday}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {greeting}, {firstName}
          </h2>
        </div>

        {/* Clean Unboxed Workspace Counts */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            <strong className="text-slate-900 dark:text-slate-100 font-semibold">{openTaskCount}</strong> open tasks
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900 dark:text-slate-100 font-semibold">{recentDocs.length}</strong> documents
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900 dark:text-slate-100 font-semibold">{recentSheets.length}</strong> sheets
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="text-slate-900 dark:text-slate-100 font-semibold">
              {checklists.filter((c) => !c.trashed).length}
            </strong>{' '}
            checklists
          </span>
        </div>
      </section>

      {/* Quick Create Bar */}
      <section aria-label={t.dashboard.quickCreate}>
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            {t.dashboard.quickCreate}
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={onQuickCreateDoc}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer group"
          >
            <FileText className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newDocument}
            </span>
          </button>

          <button
            type="button"
            onClick={onQuickCreateSheet}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newSpreadsheet}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('tasks')}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer"
          >
            <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newTask}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('calendar')}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer"
          >
            <Calendar className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newEvent}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('notes')}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer"
          >
            <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newNote}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('checklists')}
            className="flex items-center gap-2.5 px-3.5 py-3 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 hover:border-[var(--accent-primary)] text-left transition-colors cursor-pointer"
          >
            <ListChecks className="w-4 h-4 text-slate-600 dark:text-slate-300 shrink-0" />
            <span className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
              {t.dashboard.newChecklist}
            </span>
          </button>
        </div>
      </section>

      {dataLoading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-52 rounded-xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Today's Tasks */}
          <section className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.todaysTasks}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('tasks')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <span>{t.dashboard.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {todaysTasks.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                  No tasks scheduled for today yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('tasks')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create a task
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {todaysTasks.map((task) => (
                  <li key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleTaskCompleted(task.id, !task.completed)}
                      className="flex items-center gap-3 min-w-0 text-left flex-1 cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                          task.completed
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <span
                        className={`text-sm truncate ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {task.title}
                      </span>
                    </button>
                    <span className="text-xs text-slate-400 dark:text-slate-500 shrink-0 capitalize tabular-nums">
                      {task.priority}
                      {task.dueDate ? ` · ${task.dueDate}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Upcoming Events */}
          <section className="lg:col-span-6 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.upcomingEvents}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('calendar')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                <span>{t.dashboard.viewAll}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            {upcomingEvents.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                  Your calendar is clear. Add an upcoming event to stay on track.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule event
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {upcomingEvents.map((ev) => (
                  <li key={ev.id} className="py-2.5 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                        {ev.title}
                      </p>
                      {ev.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {ev.description}
                        </p>
                      )}
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <p className="text-xs font-medium text-slate-700 dark:text-slate-300">{ev.date}</p>
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {ev.startTime} – {ev.endTime}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Documents */}
          <section className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.recentDocuments}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                {t.dashboard.viewAll}
              </button>
            </div>
            {recentDocs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">No documents yet.</p>
                <button
                  type="button"
                  onClick={onQuickCreateDoc}
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Create your first document
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentDocs.map((docItem) => (
                  <li key={docItem.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('documents', docItem.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-medium truncate">{docItem.title}</span>
                      <span className="text-xs text-slate-400 shrink-0 tabular-nums">
                        {formatRelativeTime(docItem.updatedAtMs)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Spreadsheets */}
          <section className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.recentSpreadsheets}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('spreadsheets')}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                {t.dashboard.viewAll}
              </button>
            </div>
            {recentSheets.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">No spreadsheets yet.</p>
                <button
                  type="button"
                  onClick={onQuickCreateSheet}
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Create your first spreadsheet
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {recentSheets.map((sheet) => (
                  <li key={sheet.id}>
                    <button
                      type="button"
                      onClick={() => onNavigate('spreadsheets', sheet.id)}
                      className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-[var(--accent-primary)] transition-colors cursor-pointer"
                    >
                      <span className="text-sm font-medium truncate">{sheet.title}</span>
                      <span className="text-xs text-slate-400 shrink-0 tabular-nums">
                        {formatRelativeTime(sheet.updatedAtMs)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Notes & Reminders */}
          <section className="lg:col-span-4 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                {t.dashboard.notesAndReminders}
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('notes')}
                className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
              >
                {t.dashboard.viewAll}
              </button>
            </div>
            {activeNotes.length === 0 && upcomingReminders.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-6 text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400 mb-3">
                  No notes or reminders saved yet.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('notes')}
                  className="text-xs font-medium text-[var(--accent-primary)] hover:underline cursor-pointer"
                >
                  Write a quick note
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {activeNotes.map((note) => (
                  <button
                    key={note.id}
                    type="button"
                    onClick={() => onNavigate('notes')}
                    className="w-full text-left py-2 border-b border-slate-100 dark:border-slate-800 last:border-b-0 cursor-pointer"
                  >
                    <div className="flex items-center gap-1.5">
                      {note.pinned && <Pin className="w-3 h-3 text-slate-400 shrink-0" />}
                      <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">
                        {note.title || 'Untitled note'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                      {note.content || `${note.checklist.length} checklist items`}
                    </p>
                  </button>
                ))}
                {upcomingReminders.map((rem) => (
                  <button
                    key={rem.id}
                    type="button"
                    onClick={() => onNavigate('tasks')}
                    className="w-full text-left flex items-center justify-between gap-2 pt-1 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <Bell className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                      <span className="truncate">{rem.title}</span>
                    </span>
                    <span className="text-slate-400 shrink-0 tabular-nums">
                      {rem.reminder.replace('T', ' ')}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
