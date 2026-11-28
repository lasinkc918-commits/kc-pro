import { ChecklistEntry, TaskItem, TaskPriority, WorkspaceBackup } from '../types/workspace';

export function generateSafeId(prefix = 'id'): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
  return `${prefix}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
}

export function calculateChecklistProgress(items: ChecklistEntry[]): {
  completed: number;
  total: number;
  percentage: number;
} {
  const total = items.length;
  if (total === 0) return { completed: 0, total: 0, percentage: 0 };
  const completed = items.filter((item) => item.done).length;
  return {
    completed,
    total,
    percentage: Math.round((completed / total) * 100),
  };
}

export function reorderList<T>(items: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex < 0 || fromIndex >= items.length || toIndex < 0 || toIndex >= items.length) {
    return items;
  }
  const copy = [...items];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

const PRIORITY_RANK: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

export interface TaskFilterOptions {
  query: string;
  status: 'all' | 'active' | 'completed' | 'today';
  priority: 'all' | TaskPriority;
  projectId: string; // 'all' | '' | specific projectId
  category: string; // 'all' | specific category
  todayISO: string;
}

export function filterAndSortTasks(tasks: TaskItem[], opts: TaskFilterOptions): TaskItem[] {
  const q = opts.query.trim().toLowerCase();
  return tasks
    .filter((t) => !t.trashed)
    .filter((t) => {
      if (opts.status === 'active' && t.completed) return false;
      if (opts.status === 'completed' && !t.completed) return false;
      if (opts.status === 'today' && t.dueDate !== opts.todayISO) return false;
      if (opts.priority !== 'all' && t.priority !== opts.priority) return false;
      if (opts.projectId !== 'all' && t.projectId !== opts.projectId) return false;
      if (opts.category !== 'all' && t.category !== opts.category) return false;
      if (q) {
        const hay = `${t.title} ${t.description} ${t.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      if (PRIORITY_RANK[a.priority] !== PRIORITY_RANK[b.priority]) {
        return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
      }
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      if (a.dueDate && !b.dueDate) return -1;
      if (!a.dueDate && b.dueDate) return 1;
      return b.updatedAtMs - a.updatedAtMs;
    });
}

export function countHtmlWords(html: string): { words: number; chars: number } {
  const plain = html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!plain) return { words: 0, chars: 0 };
  return {
    words: plain.split(' ').filter(Boolean).length,
    chars: plain.length,
  };
}

export function formatRelativeTime(timestampMs: number): string {
  if (!timestampMs) return 'Just now';
  const diff = Date.now() - timestampMs;
  if (diff < 60_000) return 'Just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`;
  const d = new Date(timestampMs);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function parseWorkspaceBackup(rawJson: string): WorkspaceBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Invalid JSON backup file.');
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file must be a JSON object.');
  }
  const obj = parsed as Record<string, unknown>;
  if (typeof obj.version !== 'number') {
    throw new Error('Missing DAYFLOW backup version header.');
  }
  const arrayFields = [
    'folders',
    'documents',
    'spreadsheets',
    'projects',
    'tasks',
    'events',
    'notes',
    'checklists',
  ] as const;
  for (const field of arrayFields) {
    if (!Array.isArray(obj[field])) {
      throw new Error(`Backup file is missing a valid "${field}" collection.`);
    }
  }
  return obj as unknown as WorkspaceBackup;
}

export function clampString(value: string, maxLength: number, fallback = ''): string {
  const trimmed = value.slice(0, maxLength);
  return trimmed.length > 0 ? trimmed : fallback;
}
