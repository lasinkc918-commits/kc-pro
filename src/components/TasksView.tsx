import React, { useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Edit3,
  FolderPlus,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { TaskItem, TaskPriority } from '../types/workspace';
import { getTodayISO } from '../utils/calendarLogic';
import { filterAndSortTasks } from '../utils/workspaceLogic';

const PROJECT_COLORS = ['#2563EB', '#4F46E5', '#059669', '#D97706', '#E11D48', '#475569'];

export function TasksView() {
  const {
    tasks,
    projects,
    createTask,
    updateTask,
    toggleTaskCompleted,
    trashTask,
    createProject,
    trashProject,
  } = useWorkspace();

  const todayISO = getTodayISO();
  const activeProjects = useMemo(
    () => projects.filter((p) => !p.trashed).sort((a, b) => a.name.localeCompare(b.name)),
    [projects]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    tasks.filter((t) => !t.trashed && t.category.trim()).forEach((t) => set.add(t.category.trim()));
    return Array.from(set).sort();
  }, [tasks]);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'today'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');

  // Task Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState('');
  const [reminder, setReminder] = useState('');
  const [projectId, setProjectId] = useState('');
  const [formError, setFormError] = useState('');

  // Project create inline state
  const [showNewProject, setShowNewProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectColor, setNewProjectColor] = useState(PROJECT_COLORS[0]);

  const filteredTasks = useMemo(
    () =>
      filterAndSortTasks(tasks, {
        query,
        status: statusFilter,
        priority: priorityFilter,
        projectId: selectedProjectId,
        category: categoryFilter,
        todayISO,
      }),
    [tasks, query, statusFilter, priorityFilter, selectedProjectId, categoryFilter, todayISO]
  );

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDueDate(todayISO);
    setPriority('medium');
    setCategory('');
    setReminder('');
    setProjectId(selectedProjectId !== 'all' ? selectedProjectId : '');
    setFormError('');
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setCategory(task.category);
    setReminder(task.reminder);
    setProjectId(task.projectId);
    setFormError('');
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a task title.');
      return;
    }
    if (editingTask) {
      await updateTask(editingTask.id, {
        title: title.trim(),
        description,
        dueDate,
        priority,
        category: category.trim(),
        reminder,
        projectId,
      });
    } else {
      await createTask({
        title: title.trim(),
        description,
        dueDate,
        priority,
        category: category.trim(),
        reminder,
        projectId,
      });
    }
    setModalOpen(false);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    const id = await createProject(newProjectName.trim(), '', newProjectColor);
    setNewProjectName('');
    setShowNewProject(false);
    setSelectedProjectId(id);
  };

  const projectMap = useMemo(() => {
    const map = new Map<string, { name: string; color: string }>();
    activeProjects.forEach((p) => map.set(p.id, { name: p.name, color: p.color }));
    return map;
  }, [activeProjects]);

  return (
    <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-6">
      {/* Projects & Categories Rail */}
      <aside className="w-full lg:w-64 shrink-0 space-y-5">
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Projects
            </h2>
            <button
              type="button"
              onClick={() => setShowNewProject((v) => !v)}
              aria-label="New project"
              className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" />
            </button>
          </div>

          {showNewProject && (
            <form onSubmit={handleCreateProject} className="space-y-2 pb-2 border-b border-slate-100 dark:border-slate-800">
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="Project name..."
                aria-label="Project name"
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {PROJECT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewProjectColor(c)}
                      aria-label={`Select project color ${c}`}
                      style={{ backgroundColor: c }}
                      className={`w-4 h-4 rounded-full cursor-pointer ${
                        newProjectColor === c ? 'ring-2 ring-offset-2 ring-slate-400' : ''
                      }`}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-medium text-white bg-[var(--accent-primary)] rounded-md cursor-pointer"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="space-y-1">
            <button
              type="button"
              onClick={() => setSelectedProjectId('all')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                selectedProjectId === 'all'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>All Projects</span>
              <span className="tabular-nums text-slate-400">
                {tasks.filter((t) => !t.trashed).length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedProjectId('')}
              className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                selectedProjectId === ''
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <span>Personal Inbox</span>
              <span className="tabular-nums text-slate-400">
                {tasks.filter((t) => !t.trashed && !t.projectId).length}
              </span>
            </button>
            {activeProjects.map((proj) => (
              <div
                key={proj.id}
                className={`group flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-medium ${
                  selectedProjectId === proj.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedProjectId(proj.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: proj.color }}
                  />
                  <span className="truncate">{proj.name}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedProjectId === proj.id) setSelectedProjectId('all');
                    void trashProject(proj.id, true);
                  }}
                  aria-label={`Delete project ${proj.name}`}
                  className="opacity-0 group-hover:opacity-100 p-0.5 text-slate-400 hover:text-red-500 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Categories */}
        {categories.length > 0 && (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              Categories
            </h2>
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                  categoryFilter === 'all'
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-medium truncate cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        )}
      </aside>

      {/* Main Task Area */}
      <div className="flex-1 min-w-0 space-y-4">
        {/* Controls Header */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search tasks..."
                aria-label="Search tasks"
                className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
              />
            </div>

            <div className="inline-flex items-center p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
              {(['all', 'today', 'active', 'completed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1.5 rounded-md font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
              className="px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 cursor-pointer"
            >
              <option value="all">All Priorities</option>
              <option value="high">High priority</option>
              <option value="medium">Medium priority</option>
              <option value="low">Low priority</option>
            </select>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            New Task
          </button>
        </div>

        {/* Task List */}
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {filteredTasks.length === 0 ? (
            <div className="p-12 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
                No tasks match your current filters.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add your first task
              </button>
            </div>
          ) : (
            filteredTasks.map((task) => {
              const proj = task.projectId ? projectMap.get(task.projectId) : null;
              const isOverdue = !task.completed && task.dueDate && task.dueDate < todayISO;
              return (
                <div
                  key={task.id}
                  className="p-4 flex items-start justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => toggleTaskCompleted(task.id, !task.completed)}
                      aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Complete "${task.title}"`}
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                        task.completed
                          ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                          : 'border-slate-300 dark:border-slate-600 hover:border-[var(--accent-primary)]'
                      }`}
                    >
                      {task.completed && <Check className="w-3.5 h-3.5" />}
                    </button>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          task.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {task.title}
                      </p>
                      {task.description && (
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
                          {task.description}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span
                          className={`font-medium capitalize ${
                            task.priority === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : task.priority === 'medium'
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-slate-500'
                          }`}
                        >
                          {task.priority} priority
                        </span>
                        {task.dueDate && (
                          <span
                            className={`inline-flex items-center gap-1 ${
                              isOverdue ? 'text-red-600 dark:text-red-400 font-medium' : ''
                            }`}
                          >
                            <Calendar className="w-3 h-3" />
                            {task.dueDate}
                            {isOverdue ? ' (Overdue)' : ''}
                          </span>
                        )}
                        {task.category && (
                          <span className="inline-flex items-center gap-1">
                            <Tag className="w-3 h-3" />
                            {task.category}
                          </span>
                        )}
                        {proj && (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-xs"
                              style={{ backgroundColor: proj.color }}
                            />
                            {proj.name}
                          </span>
                        )}
                        {task.reminder && (
                          <span className="inline-flex items-center gap-1">
                            <Bell className="w-3 h-3" />
                            {task.reminder.replace('T', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      aria-label={`Edit task ${task.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => trashTask(task.id, true)}
                      aria-label={`Delete task ${task.title}`}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Create / Edit Task Dialog */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label={editingTask ? 'Edit task' : 'Create task'}
            onSubmit={handleSaveTask}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">
                {editingTask ? 'Edit Task' : 'New Task'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && <p className="text-xs text-red-600">{formError}</p>}

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
              <span>Task title *</span>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Finalize Q4 budget review"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
              <span>Description</span>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add details, links, or notes..."
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Due date</span>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Priority</span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Category</span>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g. Work, Personal, Finance"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </label>

              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
                <span>Project</span>
                <select
                  value={projectId}
                  onChange={(e) => setProjectId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                >
                  <option value="">Personal Inbox</option>
                  {activeProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
              <span>Reminder</span>
              <input
                type="datetime-local"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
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
                {editingTask ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
