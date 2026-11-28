export type ThemeMode = 'light' | 'dark';
export type AccentColor = 'blue' | 'indigo' | 'emerald' | 'rose' | 'amber' | 'slate';
export type LanguageCode = 'en' | 'es' | 'fr' | 'de';
export type NavSection =
  | 'dashboard'
  | 'documents'
  | 'spreadsheets'
  | 'tasks'
  | 'calendar'
  | 'notes'
  | 'checklists'
  | 'files'
  | 'settings';

export type DefaultView = Exclude<NavSection, 'settings'>;

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  photoURL: string;
  theme: ThemeMode;
  accentColor: AccentColor;
  language: LanguageCode;
  defaultView: DefaultView;
  compactMode: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Folder {
  id: string;
  ownerId: string;
  name: string;
  parentId: string;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type DocPageSize = 'letter' | 'a4' | 'wide';
export type DocMargins = 'normal' | 'narrow' | 'wide';

export interface WorkspaceDocument {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  folderId: string;
  pageSize: DocPageSize;
  margins: DocMargins;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CellData {
  value: string;
  bg?: string;
  color?: string;
  bold?: boolean;
  italic?: boolean;
  align?: 'left' | 'center' | 'right';
  border?: boolean;
}

export interface CellMerge {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export interface Spreadsheet {
  id: string;
  ownerId: string;
  title: string;
  folderId: string;
  rowCount: number;
  colCount: number;
  cells: Record<string, CellData>;
  merges: CellMerge[];
  colWidths: Record<string, number>;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface Project {
  id: string;
  ownerId: string;
  name: string;
  description: string;
  color: string;
  folderId: string;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type TaskPriority = 'low' | 'medium' | 'high';

export interface TaskItem {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  completed: boolean;
  dueDate: string;
  priority: TaskPriority;
  category: string;
  reminder: string;
  projectId: string;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CalendarEvent {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  reminder: string;
  color: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type NoteColor = 'default' | 'sand' | 'sage' | 'sky' | 'lavender' | 'rose';

export interface ChecklistEntry {
  id: string;
  text: string;
  done: boolean;
}

export interface NoteItem {
  id: string;
  ownerId: string;
  title: string;
  content: string;
  color: NoteColor;
  pinned: boolean;
  archived: boolean;
  checklist: ChecklistEntry[];
  folderId: string;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface CustomChecklist {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  items: ChecklistEntry[];
  folderId: string;
  starred: boolean;
  trashed: boolean;
  trashedAt: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export interface WorkspaceBackup {
  version: number;
  exportedAt: string;
  folders: Omit<Folder, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  documents: Omit<WorkspaceDocument, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  spreadsheets: Omit<Spreadsheet, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  projects: Omit<Project, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  tasks: Omit<TaskItem, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  events: Omit<CalendarEvent, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  notes: Omit<NoteItem, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
  checklists: Omit<CustomChecklist, 'ownerId' | 'createdAtMs' | 'updatedAtMs'>[];
}
