import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from './AuthContext';
import {
  CalendarEvent,
  CellData,
  CellMerge,
  ChecklistEntry,
  CustomChecklist,
  DocMargins,
  DocPageSize,
  Folder,
  NoteColor,
  NoteItem,
  Project,
  SaveStatus,
  Spreadsheet,
  TaskItem,
  TaskPriority,
  WorkspaceBackup,
  WorkspaceDocument,
} from '../types/workspace';
import { clampString, generateSafeId } from '../utils/workspaceLogic';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

interface WorkspaceContextValue {
  folders: Folder[];
  documents: WorkspaceDocument[];
  spreadsheets: Spreadsheet[];
  projects: Project[];
  tasks: TaskItem[];
  events: CalendarEvent[];
  notes: NoteItem[];
  checklists: CustomChecklist[];
  dataLoading: boolean;
  saveStatus: SaveStatus;
  lastSavedAt: number | null;
  saveError: string | null;

  // Folders
  createFolder: (name: string, parentId?: string) => Promise<string>;
  updateFolder: (id: string, updates: Partial<Pick<Folder, 'name' | 'parentId' | 'starred'>>) => Promise<void>;
  trashFolder: (id: string, trashed: boolean) => Promise<void>;
  deleteFolderPermanently: (id: string) => Promise<void>;

  // Documents
  createDocument: (title?: string, folderId?: string, initialContent?: string) => Promise<string>;
  updateDocumentContent: (
    id: string,
    updates: Partial<Pick<WorkspaceDocument, 'title' | 'content' | 'pageSize' | 'margins'>>
  ) => Promise<void>;
  updateDocumentMeta: (
    id: string,
    updates: Partial<Pick<WorkspaceDocument, 'title' | 'folderId' | 'starred'>>
  ) => Promise<void>;
  duplicateDocument: (source: WorkspaceDocument) => Promise<string>;
  trashDocument: (id: string, trashed: boolean) => Promise<void>;
  deleteDocumentPermanently: (id: string) => Promise<void>;

  // Spreadsheets
  createSpreadsheet: (title?: string, folderId?: string) => Promise<string>;
  updateSpreadsheetData: (
    id: string,
    updates: Partial<Pick<Spreadsheet, 'title' | 'rowCount' | 'colCount' | 'cells' | 'merges' | 'colWidths'>>
  ) => Promise<void>;
  updateSpreadsheetMeta: (
    id: string,
    updates: Partial<Pick<Spreadsheet, 'title' | 'folderId' | 'starred'>>
  ) => Promise<void>;
  duplicateSpreadsheet: (source: Spreadsheet) => Promise<string>;
  trashSpreadsheet: (id: string, trashed: boolean) => Promise<void>;
  deleteSpreadsheetPermanently: (id: string) => Promise<void>;

  // Projects
  createProject: (name: string, description?: string, color?: string, folderId?: string) => Promise<string>;
  updateProject: (
    id: string,
    updates: Partial<Pick<Project, 'name' | 'description' | 'color' | 'folderId' | 'starred'>>
  ) => Promise<void>;
  trashProject: (id: string, trashed: boolean) => Promise<void>;
  deleteProjectPermanently: (id: string) => Promise<void>;

  // Tasks
  createTask: (input: {
    title: string;
    description?: string;
    dueDate?: string;
    priority?: TaskPriority;
    category?: string;
    reminder?: string;
    projectId?: string;
  }) => Promise<string>;
  updateTask: (
    id: string,
    updates: Partial<
      Pick<TaskItem, 'title' | 'description' | 'completed' | 'dueDate' | 'priority' | 'category' | 'reminder' | 'projectId'>
    >
  ) => Promise<void>;
  toggleTaskCompleted: (id: string, completed: boolean) => Promise<void>;
  trashTask: (id: string, trashed: boolean) => Promise<void>;
  deleteTaskPermanently: (id: string) => Promise<void>;

  // Calendar Events
  createEvent: (input: {
    title: string;
    description?: string;
    date: string;
    startTime?: string;
    endTime?: string;
    reminder?: string;
    color?: string;
  }) => Promise<string>;
  updateEvent: (
    id: string,
    updates: Partial<Pick<CalendarEvent, 'title' | 'description' | 'date' | 'startTime' | 'endTime' | 'reminder' | 'color'>>
  ) => Promise<void>;
  deleteEvent: (id: string) => Promise<void>;

  // Notes
  createNote: (input?: {
    title?: string;
    content?: string;
    color?: NoteColor;
    pinned?: boolean;
    checklist?: ChecklistEntry[];
    folderId?: string;
  }) => Promise<string>;
  updateNote: (
    id: string,
    updates: Partial<
      Pick<NoteItem, 'title' | 'content' | 'color' | 'pinned' | 'archived' | 'checklist' | 'folderId' | 'starred'>
    >
  ) => Promise<void>;
  trashNote: (id: string, trashed: boolean) => Promise<void>;
  deleteNotePermanently: (id: string) => Promise<void>;

  // Custom Checklists
  createChecklist: (title: string, description?: string, folderId?: string) => Promise<string>;
  updateChecklist: (
    id: string,
    updates: Partial<Pick<CustomChecklist, 'title' | 'description' | 'items' | 'folderId' | 'starred'>>
  ) => Promise<void>;
  trashChecklist: (id: string, trashed: boolean) => Promise<void>;
  deleteChecklistPermanently: (id: string) => Promise<void>;

  // Backup & Recovery
  buildBackupPayload: () => WorkspaceBackup;
  restoreBackup: (backup: WorkspaceBackup) => Promise<number>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { user, profile } = useAuth();
  const [folders, setFolders] = useState<Folder[]>([]);
  const [documents, setDocuments] = useState<WorkspaceDocument[]>([]);
  const [spreadsheets, setSpreadsheets] = useState<Spreadsheet[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [checklists, setChecklists] = useState<CustomChecklist[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const runMutation = useCallback(
    async <T,>(op: OperationType, path: string, fn: () => Promise<T>): Promise<T> => {
      setSaveStatus('saving');
      setSaveError(null);
      try {
        const res = await fn();
        setSaveStatus('saved');
        setLastSavedAt(Date.now());
        return res;
      } catch (err) {
        setSaveStatus('error');
        const msg = err instanceof Error ? err.message : 'Unable to save changes';
        setSaveError(msg);
        handleFirestoreError(err, op, path);
      }
    },
    []
  );

  // Attach real-time listeners only when authenticated AND profile exists
  useEffect(() => {
    if (!user || !profile) {
      setFolders([]);
      setDocuments([]);
      setSpreadsheets([]);
      setProjects([]);
      setTasks([]);
      setEvents([]);
      setNotes([]);
      setChecklists([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    const uid = user.uid;
    let readyCount = 0;
    const totalCollections = 8;
    const markReady = () => {
      readyCount++;
      if (readyCount >= totalCollections) setDataLoading(false);
    };

    const subscribe = <T,>(
      colName: string,
      setter: React.Dispatch<React.SetStateAction<T[]>>,
      mapDoc: (id: string, data: Record<string, unknown>) => T
    ) => {
      const colPath = `users/${uid}/${colName}`;
      const q = query(collection(db, 'users', uid, colName), where('ownerId', '==', uid));
      let initialized = false;
      return onSnapshot(
        q,
        (snap) => {
          const items = snap.docs.map((d) => mapDoc(d.id, d.data() as Record<string, unknown>));
          setter(items);
          if (!initialized) {
            initialized = true;
            markReady();
          }
        },
        (err) => {
          if (!initialized) {
            initialized = true;
            markReady();
          }
          setSaveStatus('error');
          setSaveError(err.message);
          try {
            handleFirestoreError(err, OperationType.LIST, colPath);
          } catch {
            // Logged by handleFirestoreError; surfaced in saveError banner
          }
        }
      );
    };

    const unsubs = [
      subscribe<Folder>('folders', setFolders, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        name: String(d.name || 'Untitled Folder'),
        parentId: String(d.parentId || ''),
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<WorkspaceDocument>('documents', setDocuments, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || 'Untitled Document'),
        content: String(d.content || ''),
        folderId: String(d.folderId || ''),
        pageSize: (d.pageSize as DocPageSize) || 'letter',
        margins: (d.margins as DocMargins) || 'normal',
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<Spreadsheet>('spreadsheets', setSpreadsheets, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || 'Untitled Spreadsheet'),
        folderId: String(d.folderId || ''),
        rowCount: Number(d.rowCount || 25),
        colCount: Number(d.colCount || 12),
        cells: (d.cells as Record<string, CellData>) || {},
        merges: (d.merges as CellMerge[]) || [],
        colWidths: (d.colWidths as Record<string, number>) || {},
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<Project>('projects', setProjects, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        name: String(d.name || 'Untitled Project'),
        description: String(d.description || ''),
        color: String(d.color || '#2563EB'),
        folderId: String(d.folderId || ''),
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<TaskItem>('tasks', setTasks, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || 'Untitled Task'),
        description: String(d.description || ''),
        completed: Boolean(d.completed),
        dueDate: String(d.dueDate || ''),
        priority: (d.priority as TaskPriority) || 'medium',
        category: String(d.category || ''),
        reminder: String(d.reminder || ''),
        projectId: String(d.projectId || ''),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<CalendarEvent>('events', setEvents, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || 'Untitled Event'),
        description: String(d.description || ''),
        date: String(d.date || ''),
        startTime: String(d.startTime || '09:00'),
        endTime: String(d.endTime || '10:00'),
        reminder: String(d.reminder || ''),
        color: String(d.color || '#2563EB'),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<NoteItem>('notes', setNotes, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || ''),
        content: String(d.content || ''),
        color: (d.color as NoteColor) || 'default',
        pinned: Boolean(d.pinned),
        archived: Boolean(d.archived),
        checklist: Array.isArray(d.checklist) ? (d.checklist as ChecklistEntry[]) : [],
        folderId: String(d.folderId || ''),
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
      subscribe<CustomChecklist>('checklists', setChecklists, (id, d) => ({
        id,
        ownerId: String(d.ownerId || uid),
        title: String(d.title || 'Untitled Checklist'),
        description: String(d.description || ''),
        items: Array.isArray(d.items) ? (d.items as ChecklistEntry[]) : [],
        folderId: String(d.folderId || ''),
        starred: Boolean(d.starred),
        trashed: Boolean(d.trashed),
        trashedAt: Number(d.trashedAt || 0),
        createdAtMs: toMillis(d.createdAt),
        updatedAtMs: toMillis(d.updatedAt),
      })),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [user, profile]);

  const requireUid = () => {
    if (!user) throw new Error('Not authenticated');
    return user.uid;
  };

  // Folders
  const createFolder = useCallback(
    async (name: string, parentId = '') => {
      const uid = requireUid();
      const id = generateSafeId('fld');
      const path = `users/${uid}/folders/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'folders', id), {
          ownerId: uid,
          name: clampString(name.trim(), 120, 'New Folder'),
          parentId: clampString(parentId, 128),
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateFolder = useCallback(
    async (id: string, updates: Partial<Pick<Folder, 'name' | 'parentId' | 'starred'>>) => {
      const uid = requireUid();
      const path = `users/${uid}/folders/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) payload.name = clampString(updates.name.trim(), 120, 'Folder');
      if (updates.parentId !== undefined) payload.parentId = clampString(updates.parentId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'folders', id), payload));
    },
    [user, runMutation]
  );

  const trashFolder = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/folders/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'folders', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteFolderPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/folders/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'folders', id)));
    },
    [user, runMutation]
  );

  // Documents
  const createDocument = useCallback(
    async (title = 'Untitled Document', folderId = '', initialContent = '<p></p>') => {
      const uid = requireUid();
      const id = generateSafeId('doc');
      const path = `users/${uid}/documents/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'documents', id), {
          ownerId: uid,
          title: clampString(title.trim(), 200, 'Untitled Document'),
          content: clampString(initialContent, 400000),
          folderId: clampString(folderId, 128),
          pageSize: 'letter',
          margins: 'normal',
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateDocumentContent = useCallback(
    async (
      id: string,
      updates: Partial<Pick<WorkspaceDocument, 'title' | 'content' | 'pageSize' | 'margins'>>
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/documents/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Document');
      if (updates.content !== undefined) payload.content = clampString(updates.content, 400000);
      if (updates.pageSize !== undefined) payload.pageSize = updates.pageSize;
      if (updates.margins !== undefined) payload.margins = updates.margins;
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'documents', id), payload));
    },
    [user, runMutation]
  );

  const updateDocumentMeta = useCallback(
    async (id: string, updates: Partial<Pick<WorkspaceDocument, 'title' | 'folderId' | 'starred'>>) => {
      const uid = requireUid();
      const path = `users/${uid}/documents/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Document');
      if (updates.folderId !== undefined) payload.folderId = clampString(updates.folderId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'documents', id), payload));
    },
    [user, runMutation]
  );

  const duplicateDocument = useCallback(
    async (source: WorkspaceDocument) => {
      const uid = requireUid();
      const id = generateSafeId('doc');
      const path = `users/${uid}/documents/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'documents', id), {
          ownerId: uid,
          title: clampString(`${source.title} (Copy)`, 200, 'Untitled Document (Copy)'),
          content: clampString(source.content, 400000),
          folderId: source.folderId,
          pageSize: source.pageSize,
          margins: source.margins,
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const trashDocument = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/documents/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'documents', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteDocumentPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/documents/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'documents', id)));
    },
    [user, runMutation]
  );

  // Spreadsheets
  const createSpreadsheet = useCallback(
    async (title = 'Untitled Spreadsheet', folderId = '') => {
      const uid = requireUid();
      const id = generateSafeId('sht');
      const path = `users/${uid}/spreadsheets/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'spreadsheets', id), {
          ownerId: uid,
          title: clampString(title.trim(), 200, 'Untitled Spreadsheet'),
          folderId: clampString(folderId, 128),
          rowCount: 25,
          colCount: 12,
          cells: {},
          merges: [],
          colWidths: {},
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateSpreadsheetData = useCallback(
    async (
      id: string,
      updates: Partial<Pick<Spreadsheet, 'title' | 'rowCount' | 'colCount' | 'cells' | 'merges' | 'colWidths'>>
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/spreadsheets/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Spreadsheet');
      if (updates.rowCount !== undefined) payload.rowCount = Math.max(1, Math.min(200, Math.round(updates.rowCount)));
      if (updates.colCount !== undefined) payload.colCount = Math.max(1, Math.min(52, Math.round(updates.colCount)));
      if (updates.cells !== undefined) payload.cells = updates.cells;
      if (updates.merges !== undefined) payload.merges = updates.merges.slice(0, 100);
      if (updates.colWidths !== undefined) payload.colWidths = updates.colWidths;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'spreadsheets', id), payload)
      );
    },
    [user, runMutation]
  );

  const updateSpreadsheetMeta = useCallback(
    async (id: string, updates: Partial<Pick<Spreadsheet, 'title' | 'folderId' | 'starred'>>) => {
      const uid = requireUid();
      const path = `users/${uid}/spreadsheets/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Spreadsheet');
      if (updates.folderId !== undefined) payload.folderId = clampString(updates.folderId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'spreadsheets', id), payload)
      );
    },
    [user, runMutation]
  );

  const duplicateSpreadsheet = useCallback(
    async (source: Spreadsheet) => {
      const uid = requireUid();
      const id = generateSafeId('sht');
      const path = `users/${uid}/spreadsheets/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'spreadsheets', id), {
          ownerId: uid,
          title: clampString(`${source.title} (Copy)`, 200, 'Untitled Spreadsheet (Copy)'),
          folderId: source.folderId,
          rowCount: source.rowCount,
          colCount: source.colCount,
          cells: source.cells,
          merges: source.merges.slice(0, 100),
          colWidths: source.colWidths,
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const trashSpreadsheet = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/spreadsheets/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'spreadsheets', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteSpreadsheetPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/spreadsheets/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'spreadsheets', id)));
    },
    [user, runMutation]
  );

  // Projects
  const createProject = useCallback(
    async (name: string, description = '', color = '#2563EB', folderId = '') => {
      const uid = requireUid();
      const id = generateSafeId('prj');
      const path = `users/${uid}/projects/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'projects', id), {
          ownerId: uid,
          name: clampString(name.trim(), 120, 'New Project'),
          description: clampString(description, 1000),
          color: clampString(color, 32, '#2563EB'),
          folderId: clampString(folderId, 128),
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateProject = useCallback(
    async (id: string, updates: Partial<Pick<Project, 'name' | 'description' | 'color' | 'folderId' | 'starred'>>) => {
      const uid = requireUid();
      const path = `users/${uid}/projects/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.name !== undefined) payload.name = clampString(updates.name.trim(), 120, 'Project');
      if (updates.description !== undefined) payload.description = clampString(updates.description, 1000);
      if (updates.color !== undefined) payload.color = clampString(updates.color, 32, '#2563EB');
      if (updates.folderId !== undefined) payload.folderId = clampString(updates.folderId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'projects', id), payload));
    },
    [user, runMutation]
  );

  const trashProject = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/projects/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'projects', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteProjectPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/projects/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'projects', id)));
    },
    [user, runMutation]
  );

  // Tasks
  const createTask = useCallback(
    async (input: {
      title: string;
      description?: string;
      dueDate?: string;
      priority?: TaskPriority;
      category?: string;
      reminder?: string;
      projectId?: string;
    }) => {
      const uid = requireUid();
      const id = generateSafeId('tsk');
      const path = `users/${uid}/tasks/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'tasks', id), {
          ownerId: uid,
          title: clampString(input.title.trim(), 200, 'Untitled Task'),
          description: clampString(input.description || '', 4000),
          completed: false,
          dueDate: clampString(input.dueDate || '', 32),
          priority: input.priority || 'medium',
          category: clampString(input.category || '', 80),
          reminder: clampString(input.reminder || '', 64),
          projectId: clampString(input.projectId || '', 128),
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateTask = useCallback(
    async (
      id: string,
      updates: Partial<
        Pick<
          TaskItem,
          'title' | 'description' | 'completed' | 'dueDate' | 'priority' | 'category' | 'reminder' | 'projectId'
        >
      >
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Task');
      if (updates.description !== undefined) payload.description = clampString(updates.description, 4000);
      if (updates.completed !== undefined) payload.completed = Boolean(updates.completed);
      if (updates.dueDate !== undefined) payload.dueDate = clampString(updates.dueDate, 32);
      if (updates.priority !== undefined) payload.priority = updates.priority;
      if (updates.category !== undefined) payload.category = clampString(updates.category, 80);
      if (updates.reminder !== undefined) payload.reminder = clampString(updates.reminder, 64);
      if (updates.projectId !== undefined) payload.projectId = clampString(updates.projectId, 128);
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'tasks', id), payload));
    },
    [user, runMutation]
  );

  const toggleTaskCompleted = useCallback(
    async (id: string, completed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'tasks', id), {
          completed,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const trashTask = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'tasks', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteTaskPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'tasks', id)));
    },
    [user, runMutation]
  );

  // Events
  const createEvent = useCallback(
    async (input: {
      title: string;
      description?: string;
      date: string;
      startTime?: string;
      endTime?: string;
      reminder?: string;
      color?: string;
    }) => {
      const uid = requireUid();
      const id = generateSafeId('evt');
      const path = `users/${uid}/events/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'events', id), {
          ownerId: uid,
          title: clampString(input.title.trim(), 200, 'Untitled Event'),
          description: clampString(input.description || '', 4000),
          date: input.date,
          startTime: clampString(input.startTime || '09:00', 16),
          endTime: clampString(input.endTime || '10:00', 16),
          reminder: clampString(input.reminder || '', 64),
          color: clampString(input.color || '#2563EB', 32, '#2563EB'),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateEvent = useCallback(
    async (
      id: string,
      updates: Partial<
        Pick<CalendarEvent, 'title' | 'description' | 'date' | 'startTime' | 'endTime' | 'reminder' | 'color'>
      >
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/events/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Event');
      if (updates.description !== undefined) payload.description = clampString(updates.description, 4000);
      if (updates.date !== undefined) payload.date = updates.date;
      if (updates.startTime !== undefined) payload.startTime = clampString(updates.startTime, 16);
      if (updates.endTime !== undefined) payload.endTime = clampString(updates.endTime, 16);
      if (updates.reminder !== undefined) payload.reminder = clampString(updates.reminder, 64);
      if (updates.color !== undefined) payload.color = clampString(updates.color, 32, '#2563EB');
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'events', id), payload));
    },
    [user, runMutation]
  );

  const deleteEvent = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/events/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'events', id)));
    },
    [user, runMutation]
  );

  // Notes
  const createNote = useCallback(
    async (input?: {
      title?: string;
      content?: string;
      color?: NoteColor;
      pinned?: boolean;
      checklist?: ChecklistEntry[];
      folderId?: string;
    }) => {
      const uid = requireUid();
      const id = generateSafeId('nte');
      const path = `users/${uid}/notes/${id}`;
      const cleanChecklist = (input?.checklist || []).slice(0, 200).map((item) => ({
        id: clampString(item.id || generateSafeId('chk'), 128),
        text: clampString(item.text || '', 500),
        done: Boolean(item.done),
      }));
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'notes', id), {
          ownerId: uid,
          title: clampString(input?.title || '', 200),
          content: clampString(input?.content || '', 20000),
          color: input?.color || 'default',
          pinned: Boolean(input?.pinned),
          archived: false,
          checklist: cleanChecklist,
          folderId: clampString(input?.folderId || '', 128),
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateNote = useCallback(
    async (
      id: string,
      updates: Partial<
        Pick<NoteItem, 'title' | 'content' | 'color' | 'pinned' | 'archived' | 'checklist' | 'folderId' | 'starred'>
      >
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/notes/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title, 200);
      if (updates.content !== undefined) payload.content = clampString(updates.content, 20000);
      if (updates.color !== undefined) payload.color = updates.color;
      if (updates.pinned !== undefined) payload.pinned = Boolean(updates.pinned);
      if (updates.archived !== undefined) payload.archived = Boolean(updates.archived);
      if (updates.checklist !== undefined) {
        payload.checklist = updates.checklist.slice(0, 200).map((item) => ({
          id: clampString(item.id || generateSafeId('chk'), 128),
          text: clampString(item.text || '', 500),
          done: Boolean(item.done),
        }));
      }
      if (updates.folderId !== undefined) payload.folderId = clampString(updates.folderId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () => updateDoc(doc(db, 'users', uid, 'notes', id), payload));
    },
    [user, runMutation]
  );

  const trashNote = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/notes/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'notes', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteNotePermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/notes/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'notes', id)));
    },
    [user, runMutation]
  );

  // Checklists
  const createChecklist = useCallback(
    async (title: string, description = '', folderId = '') => {
      const uid = requireUid();
      const id = generateSafeId('lst');
      const path = `users/${uid}/checklists/${id}`;
      await runMutation(OperationType.CREATE, path, () =>
        setDoc(doc(db, 'users', uid, 'checklists', id), {
          ownerId: uid,
          title: clampString(title.trim(), 200, 'Untitled Checklist'),
          description: clampString(description, 1000),
          items: [],
          folderId: clampString(folderId, 128),
          starred: false,
          trashed: false,
          trashedAt: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      return id;
    },
    [user, runMutation]
  );

  const updateChecklist = useCallback(
    async (
      id: string,
      updates: Partial<Pick<CustomChecklist, 'title' | 'description' | 'items' | 'folderId' | 'starred'>>
    ) => {
      const uid = requireUid();
      const path = `users/${uid}/checklists/${id}`;
      const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
      if (updates.title !== undefined) payload.title = clampString(updates.title.trim(), 200, 'Untitled Checklist');
      if (updates.description !== undefined) payload.description = clampString(updates.description, 1000);
      if (updates.items !== undefined) {
        payload.items = updates.items.slice(0, 500).map((item) => ({
          id: clampString(item.id || generateSafeId('itm'), 128),
          text: clampString(item.text || '', 500),
          done: Boolean(item.done),
        }));
      }
      if (updates.folderId !== undefined) payload.folderId = clampString(updates.folderId, 128);
      if (updates.starred !== undefined) payload.starred = Boolean(updates.starred);
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'checklists', id), payload)
      );
    },
    [user, runMutation]
  );

  const trashChecklist = useCallback(
    async (id: string, trashed: boolean) => {
      const uid = requireUid();
      const path = `users/${uid}/checklists/${id}`;
      await runMutation(OperationType.UPDATE, path, () =>
        updateDoc(doc(db, 'users', uid, 'checklists', id), {
          trashed,
          trashedAt: trashed ? Date.now() : 0,
          updatedAt: serverTimestamp(),
        })
      );
    },
    [user, runMutation]
  );

  const deleteChecklistPermanently = useCallback(
    async (id: string) => {
      const uid = requireUid();
      const path = `users/${uid}/checklists/${id}`;
      await runMutation(OperationType.DELETE, path, () => deleteDoc(doc(db, 'users', uid, 'checklists', id)));
    },
    [user, runMutation]
  );

  // Backup & Recovery
  const buildBackupPayload = useCallback((): WorkspaceBackup => {
    const strip = <T extends { ownerId: string; createdAtMs: number; updatedAtMs: number }>(arr: T[]) =>
      arr.map(({ ownerId: _o, createdAtMs: _c, updatedAtMs: _u, ...rest }) => rest);
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      folders: strip(folders),
      documents: strip(documents),
      spreadsheets: strip(spreadsheets),
      projects: strip(projects),
      tasks: strip(tasks),
      events: strip(events),
      notes: strip(notes),
      checklists: strip(checklists),
    };
  }, [folders, documents, spreadsheets, projects, tasks, events, notes, checklists]);

  const restoreBackup = useCallback(
    async (backup: WorkspaceBackup): Promise<number> => {
      const uid = requireUid();
      let imported = 0;
      const operations: Array<{ col: string; id: string; data: Record<string, unknown> }> = [];

      backup.folders.forEach((f) =>
        operations.push({
          col: 'folders',
          id: generateSafeId('fld'),
          data: {
            ownerId: uid,
            name: clampString(f.name || 'Restored Folder', 120, 'Restored Folder'),
            parentId: clampString(f.parentId || '', 128),
            starred: Boolean(f.starred),
            trashed: Boolean(f.trashed),
            trashedAt: Number(f.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.documents.forEach((d) =>
        operations.push({
          col: 'documents',
          id: generateSafeId('doc'),
          data: {
            ownerId: uid,
            title: clampString(d.title || 'Restored Document', 200, 'Restored Document'),
            content: clampString(d.content || '', 400000),
            folderId: clampString(d.folderId || '', 128),
            pageSize: ['letter', 'a4', 'wide'].includes(d.pageSize) ? d.pageSize : 'letter',
            margins: ['normal', 'narrow', 'wide'].includes(d.margins) ? d.margins : 'normal',
            starred: Boolean(d.starred),
            trashed: Boolean(d.trashed),
            trashedAt: Number(d.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.spreadsheets.forEach((s) =>
        operations.push({
          col: 'spreadsheets',
          id: generateSafeId('sht'),
          data: {
            ownerId: uid,
            title: clampString(s.title || 'Restored Spreadsheet', 200, 'Restored Spreadsheet'),
            folderId: clampString(s.folderId || '', 128),
            rowCount: Math.max(1, Math.min(200, Math.round(Number(s.rowCount || 25)))),
            colCount: Math.max(1, Math.min(52, Math.round(Number(s.colCount || 12)))),
            cells: s.cells && typeof s.cells === 'object' ? s.cells : {},
            merges: Array.isArray(s.merges) ? s.merges.slice(0, 100) : [],
            colWidths: s.colWidths && typeof s.colWidths === 'object' ? s.colWidths : {},
            starred: Boolean(s.starred),
            trashed: Boolean(s.trashed),
            trashedAt: Number(s.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.projects.forEach((p) =>
        operations.push({
          col: 'projects',
          id: generateSafeId('prj'),
          data: {
            ownerId: uid,
            name: clampString(p.name || 'Restored Project', 120, 'Restored Project'),
            description: clampString(p.description || '', 1000),
            color: clampString(p.color || '#2563EB', 32, '#2563EB'),
            folderId: clampString(p.folderId || '', 128),
            starred: Boolean(p.starred),
            trashed: Boolean(p.trashed),
            trashedAt: Number(p.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.tasks.forEach((t) =>
        operations.push({
          col: 'tasks',
          id: generateSafeId('tsk'),
          data: {
            ownerId: uid,
            title: clampString(t.title || 'Restored Task', 200, 'Restored Task'),
            description: clampString(t.description || '', 4000),
            completed: Boolean(t.completed),
            dueDate: clampString(t.dueDate || '', 32),
            priority: ['low', 'medium', 'high'].includes(t.priority) ? t.priority : 'medium',
            category: clampString(t.category || '', 80),
            reminder: clampString(t.reminder || '', 64),
            projectId: clampString(t.projectId || '', 128),
            trashed: Boolean(t.trashed),
            trashedAt: Number(t.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.events.forEach((e) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) return;
        operations.push({
          col: 'events',
          id: generateSafeId('evt'),
          data: {
            ownerId: uid,
            title: clampString(e.title || 'Restored Event', 200, 'Restored Event'),
            description: clampString(e.description || '', 4000),
            date: e.date,
            startTime: clampString(e.startTime || '09:00', 16),
            endTime: clampString(e.endTime || '10:00', 16),
            reminder: clampString(e.reminder || '', 64),
            color: clampString(e.color || '#2563EB', 32, '#2563EB'),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      });

      backup.notes.forEach((n) =>
        operations.push({
          col: 'notes',
          id: generateSafeId('nte'),
          data: {
            ownerId: uid,
            title: clampString(n.title || '', 200),
            content: clampString(n.content || '', 20000),
            color: ['default', 'sand', 'sage', 'sky', 'lavender', 'rose'].includes(n.color) ? n.color : 'default',
            pinned: Boolean(n.pinned),
            archived: Boolean(n.archived),
            checklist: Array.isArray(n.checklist)
              ? n.checklist.slice(0, 200).map((c) => ({
                  id: generateSafeId('chk'),
                  text: clampString(c.text || '', 500),
                  done: Boolean(c.done),
                }))
              : [],
            folderId: clampString(n.folderId || '', 128),
            starred: Boolean(n.starred),
            trashed: Boolean(n.trashed),
            trashedAt: Number(n.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      backup.checklists.forEach((cl) =>
        operations.push({
          col: 'checklists',
          id: generateSafeId('lst'),
          data: {
            ownerId: uid,
            title: clampString(cl.title || 'Restored Checklist', 200, 'Restored Checklist'),
            description: clampString(cl.description || '', 1000),
            items: Array.isArray(cl.items)
              ? cl.items.slice(0, 500).map((c) => ({
                  id: generateSafeId('itm'),
                  text: clampString(c.text || '', 500),
                  done: Boolean(c.done),
                }))
              : [],
            folderId: clampString(cl.folderId || '', 128),
            starred: Boolean(cl.starred),
            trashed: Boolean(cl.trashed),
            trashedAt: Number(cl.trashedAt || 0),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        })
      );

      // Commit in Firestore batches of 400
      for (let i = 0; i < operations.length; i += 400) {
        const chunk = operations.slice(i, i + 400);
        await runMutation(OperationType.WRITE, `users/${uid}/backup-restore`, async () => {
          const batch = writeBatch(db);
          chunk.forEach((op) => {
            batch.set(doc(db, 'users', uid, op.col, op.id), op.data);
          });
          await batch.commit();
        });
        imported += chunk.length;
      }
      return imported;
    },
    [user, runMutation]
  );

  return (
    <WorkspaceContext.Provider
      value={{
        folders,
        documents,
        spreadsheets,
        projects,
        tasks,
        events,
        notes,
        checklists,
        dataLoading,
        saveStatus,
        lastSavedAt,
        saveError,
        createFolder,
        updateFolder,
        trashFolder,
        deleteFolderPermanently,
        createDocument,
        updateDocumentContent,
        updateDocumentMeta,
        duplicateDocument,
        trashDocument,
        deleteDocumentPermanently,
        createSpreadsheet,
        updateSpreadsheetData,
        updateSpreadsheetMeta,
        duplicateSpreadsheet,
        trashSpreadsheet,
        deleteSpreadsheetPermanently,
        createProject,
        updateProject,
        trashProject,
        deleteProjectPermanently,
        createTask,
        updateTask,
        toggleTaskCompleted,
        trashTask,
        deleteTaskPermanently,
        createEvent,
        updateEvent,
        deleteEvent,
        createNote,
        updateNote,
        trashNote,
        deleteNotePermanently,
        createChecklist,
        updateChecklist,
        trashChecklist,
        deleteChecklistPermanently,
        buildBackupPayload,
        restoreBackup,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
