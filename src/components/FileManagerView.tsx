import React, { useMemo, useState } from 'react';
import {
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  FileText,
  Folder as FolderIcon,
  FolderInput,
  FolderKanban,
  FolderPlus,
  ListChecks,
  RotateCcw,
  Search,
  Star,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { NavSection } from '../types/workspace';
import { formatRelativeTime } from '../utils/workspaceLogic';

interface FileManagerViewProps {
  onOpenDocument: (id: string) => void;
  onOpenSpreadsheet: (id: string) => void;
  onNavigate: (section: NavSection) => void;
}

type FileEntryType = 'folder' | 'document' | 'spreadsheet' | 'note' | 'checklist' | 'project' | 'task';

interface UnifiedEntry {
  id: string;
  type: FileEntryType;
  title: string;
  folderId: string;
  starred: boolean;
  trashed: boolean;
  updatedAtMs: number;
}

export function FileManagerView({
  onOpenDocument,
  onOpenSpreadsheet,
  onNavigate,
}: FileManagerViewProps) {
  const {
    folders,
    documents,
    spreadsheets,
    notes,
    checklists,
    projects,
    tasks,
    createFolder,
    updateFolder,
    trashFolder,
    deleteFolderPermanently,
    updateDocumentMeta,
    trashDocument,
    deleteDocumentPermanently,
    updateSpreadsheetMeta,
    trashSpreadsheet,
    deleteSpreadsheetPermanently,
    updateNote,
    trashNote,
    deleteNotePermanently,
    updateChecklist,
    trashChecklist,
    deleteChecklistPermanently,
    updateProject,
    trashProject,
    deleteProjectPermanently,
    trashTask,
    deleteTaskPermanently,
  } = useWorkspace();

  const [scope, setScope] = useState<'browse' | 'starred' | 'trash'>('browse');
  const [currentFolderId, setCurrentFolderId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modals
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [renameTarget, setRenameTarget] = useState<UnifiedEntry | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [moveTarget, setMoveTarget] = useState<UnifiedEntry | null>(null);
  const [moveDestFolderId, setMoveDestFolderId] = useState('');

  const allEntries = useMemo<UnifiedEntry[]>(() => {
    const list: UnifiedEntry[] = [];
    folders.forEach((f) =>
      list.push({
        id: f.id,
        type: 'folder',
        title: f.name,
        folderId: f.parentId,
        starred: f.starred,
        trashed: f.trashed,
        updatedAtMs: f.updatedAtMs,
      })
    );
    documents.forEach((d) =>
      list.push({
        id: d.id,
        type: 'document',
        title: d.title,
        folderId: d.folderId,
        starred: d.starred,
        trashed: d.trashed,
        updatedAtMs: d.updatedAtMs,
      })
    );
    spreadsheets.forEach((s) =>
      list.push({
        id: s.id,
        type: 'spreadsheet',
        title: s.title,
        folderId: s.folderId,
        starred: s.starred,
        trashed: s.trashed,
        updatedAtMs: s.updatedAtMs,
      })
    );
    notes.forEach((n) =>
      list.push({
        id: n.id,
        type: 'note',
        title: n.title || 'Untitled Note',
        folderId: n.folderId,
        starred: n.starred,
        trashed: n.trashed,
        updatedAtMs: n.updatedAtMs,
      })
    );
    checklists.forEach((c) =>
      list.push({
        id: c.id,
        type: 'checklist',
        title: c.title,
        folderId: c.folderId,
        starred: c.starred,
        trashed: c.trashed,
        updatedAtMs: c.updatedAtMs,
      })
    );
    projects.forEach((p) =>
      list.push({
        id: p.id,
        type: 'project',
        title: p.name,
        folderId: p.folderId,
        starred: p.starred,
        trashed: p.trashed,
        updatedAtMs: p.updatedAtMs,
      })
    );
    tasks
      .filter((t) => t.trashed)
      .forEach((t) =>
        list.push({
          id: t.id,
          type: 'task',
          title: t.title,
          folderId: '',
          starred: false,
          trashed: true,
          updatedAtMs: t.updatedAtMs,
        })
      );
    return list;
  }, [folders, documents, spreadsheets, notes, checklists, projects, tasks]);

  const activeFolders = useMemo(
    () => folders.filter((f) => !f.trashed).sort((a, b) => a.name.localeCompare(b.name)),
    [folders]
  );

  // Build folder breadcrumb chain
  const breadcrumbs = useMemo(() => {
    const chain: { id: string; name: string }[] = [];
    let cursor = currentFolderId;
    const guard = new Set<string>();
    while (cursor && !guard.has(cursor)) {
      guard.add(cursor);
      const found = folders.find((f) => f.id === cursor && !f.trashed);
      if (!found) break;
      chain.unshift({ id: found.id, name: found.name });
      cursor = found.parentId;
    }
    return chain;
  }, [currentFolderId, folders]);

  const visibleEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allEntries
      .filter((entry) => {
        if (scope === 'trash') return entry.trashed;
        if (entry.trashed) return false;
        if (scope === 'starred') return entry.starred;
        if (q) return entry.title.toLowerCase().includes(q);
        return entry.folderId === currentFolderId;
      })
      .filter((entry) => (!q ? true : entry.title.toLowerCase().includes(q)))
      .sort((a, b) => {
        if (a.type === 'folder' && b.type !== 'folder') return -1;
        if (a.type !== 'folder' && b.type === 'folder') return 1;
        return b.updatedAtMs - a.updatedAtMs;
      });
  }, [allEntries, scope, currentFolderId, searchQuery]);

  const trashCount = useMemo(() => allEntries.filter((e) => e.trashed).length, [allEntries]);

  const handleOpenEntry = (entry: UnifiedEntry) => {
    if (entry.trashed) return;
    if (entry.type === 'folder') {
      setScope('browse');
      setSearchQuery('');
      setCurrentFolderId(entry.id);
    } else if (entry.type === 'document') {
      onOpenDocument(entry.id);
    } else if (entry.type === 'spreadsheet') {
      onOpenSpreadsheet(entry.id);
    } else if (entry.type === 'note') {
      onNavigate('notes');
    } else if (entry.type === 'checklist') {
      onNavigate('checklists');
    } else if (entry.type === 'project') {
      onNavigate('tasks');
    }
  };

  const handleToggleStar = async (entry: UnifiedEntry) => {
    const next = !entry.starred;
    if (entry.type === 'folder') await updateFolder(entry.id, { starred: next });
    else if (entry.type === 'document') await updateDocumentMeta(entry.id, { starred: next });
    else if (entry.type === 'spreadsheet') await updateSpreadsheetMeta(entry.id, { starred: next });
    else if (entry.type === 'note') await updateNote(entry.id, { starred: next });
    else if (entry.type === 'checklist') await updateChecklist(entry.id, { starred: next });
    else if (entry.type === 'project') await updateProject(entry.id, { starred: next });
  };

  const handleTrashToggle = async (entry: UnifiedEntry, trashed: boolean) => {
    if (entry.type === 'folder') await trashFolder(entry.id, trashed);
    else if (entry.type === 'document') await trashDocument(entry.id, trashed);
    else if (entry.type === 'spreadsheet') await trashSpreadsheet(entry.id, trashed);
    else if (entry.type === 'note') await trashNote(entry.id, trashed);
    else if (entry.type === 'checklist') await trashChecklist(entry.id, trashed);
    else if (entry.type === 'project') await trashProject(entry.id, trashed);
    else if (entry.type === 'task') await trashTask(entry.id, trashed);
  };

  const handlePermanentDelete = async (entry: UnifiedEntry) => {
    if (entry.type === 'folder') await deleteFolderPermanently(entry.id);
    else if (entry.type === 'document') await deleteDocumentPermanently(entry.id);
    else if (entry.type === 'spreadsheet') await deleteSpreadsheetPermanently(entry.id);
    else if (entry.type === 'note') await deleteNotePermanently(entry.id);
    else if (entry.type === 'checklist') await deleteChecklistPermanently(entry.id);
    else if (entry.type === 'project') await deleteProjectPermanently(entry.id);
    else if (entry.type === 'task') await deleteTaskPermanently(entry.id);
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    await createFolder(newFolderName.trim(), scope === 'browse' ? currentFolderId : '');
    setNewFolderName('');
    setShowNewFolder(false);
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !renameDraft.trim()) return;
    const trimmed = renameDraft.trim();
    if (renameTarget.type === 'folder') await updateFolder(renameTarget.id, { name: trimmed });
    else if (renameTarget.type === 'document') await updateDocumentMeta(renameTarget.id, { title: trimmed });
    else if (renameTarget.type === 'spreadsheet')
      await updateSpreadsheetMeta(renameTarget.id, { title: trimmed });
    else if (renameTarget.type === 'note') await updateNote(renameTarget.id, { title: trimmed });
    else if (renameTarget.type === 'checklist') await updateChecklist(renameTarget.id, { title: trimmed });
    else if (renameTarget.type === 'project') await updateProject(renameTarget.id, { name: trimmed });
    setRenameTarget(null);
  };

  const handleMoveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moveTarget) return;
    if (moveTarget.type === 'folder') {
      if (moveDestFolderId === moveTarget.id) return;
      await updateFolder(moveTarget.id, { parentId: moveDestFolderId });
    } else if (moveTarget.type === 'document') {
      await updateDocumentMeta(moveTarget.id, { folderId: moveDestFolderId });
    } else if (moveTarget.type === 'spreadsheet') {
      await updateSpreadsheetMeta(moveTarget.id, { folderId: moveDestFolderId });
    } else if (moveTarget.type === 'note') {
      await updateNote(moveTarget.id, { folderId: moveDestFolderId });
    } else if (moveTarget.type === 'checklist') {
      await updateChecklist(moveTarget.id, { folderId: moveDestFolderId });
    } else if (moveTarget.type === 'project') {
      await updateProject(moveTarget.id, { folderId: moveDestFolderId });
    }
    setMoveTarget(null);
  };

  const renderIcon = (type: FileEntryType) => {
    switch (type) {
      case 'folder':
        return <FolderIcon className="w-4 h-4 text-amber-500 shrink-0" />;
      case 'document':
        return <FileText className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />;
      case 'spreadsheet':
        return <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />;
      case 'note':
        return <StickyNote className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />;
      case 'checklist':
        return <ListChecks className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />;
      default:
        return <FolderKanban className="w-4 h-4 text-slate-500 shrink-0" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5">
      {/* Top Toolbar */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setScope('browse')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              scope === 'browse'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            All Files
          </button>
          <button
            type="button"
            onClick={() => setScope('starred')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer ${
              scope === 'starred'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Starred
          </button>
          <button
            type="button"
            onClick={() => setScope('trash')}
            className={`px-3 py-1.5 rounded-md font-medium cursor-pointer tabular-nums ${
              scope === 'trash'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Recently Deleted ({trashCount})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56 sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search all files..."
              aria-label="Search all files"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
          {scope === 'browse' && (
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              New Folder
            </button>
          )}
        </div>
      </div>

      {/* Folder Breadcrumbs */}
      {scope === 'browse' && !searchQuery && (
        <nav aria-label="Folder breadcrumbs" className="flex items-center flex-wrap gap-1.5 text-xs px-1">
          <button
            type="button"
            onClick={() => setCurrentFolderId('')}
            className={`font-medium hover:underline cursor-pointer ${
              currentFolderId === '' ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500'
            }`}
          >
            Workspace Root
          </button>
          {breadcrumbs.map((crumb) => (
            <React.Fragment key={crumb.id}>
              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
              <button
                type="button"
                onClick={() => setCurrentFolderId(crumb.id)}
                className={`font-medium hover:underline cursor-pointer ${
                  currentFolderId === crumb.id ? 'text-slate-900 dark:text-slate-100' : 'text-slate-500'
                }`}
              >
                {crumb.name}
              </button>
            </React.Fragment>
          ))}
        </nav>
      )}

      {/* Files Table */}
      <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-x-auto">
        {visibleEntries.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {scope === 'trash'
                ? 'Recently deleted is empty.'
                : scope === 'starred'
                ? 'No starred files yet. Star important files to reach them quickly.'
                : searchQuery
                ? 'No matching files found.'
                : 'This folder is empty. Create a subfolder or organize documents, sheets, notes, checklists, and projects here.'}
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Last Modified</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {visibleEntries.map((entry) => (
                <tr
                  key={`${entry.type}_${entry.id}`}
                  className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleOpenEntry(entry)}
                      className="flex items-center gap-2.5 text-left font-medium text-slate-900 dark:text-slate-100 hover:text-[var(--accent-primary)] cursor-pointer"
                    >
                      {renderIcon(entry.type)}
                      <span className="truncate max-w-[260px] sm:max-w-md">{entry.title}</span>
                    </button>
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 capitalize">
                    {entry.type}
                  </td>
                  <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
                    {formatRelativeTime(entry.updatedAtMs)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-1">
                      {scope === 'trash' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleTrashToggle(entry, false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => void handlePermanentDelete(entry)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete Forever
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleToggleStar(entry)}
                            aria-label={entry.starred ? `Unstar ${entry.title}` : `Star ${entry.title}`}
                            className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Star
                              className={`w-4 h-4 ${
                                entry.starred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRenameTarget(entry);
                              setRenameDraft(entry.title);
                            }}
                            aria-label={`Rename ${entry.title}`}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMoveTarget(entry);
                              setMoveDestFolderId(entry.folderId);
                            }}
                            aria-label={`Move ${entry.title}`}
                            className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <FolderInput className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleTrashToggle(entry, true)}
                            aria-label={`Move ${entry.title} to trash`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* New Folder Dialog */}
      {showNewFolder && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Create folder"
            onSubmit={handleCreateFolder}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 w-full max-w-sm space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">New Folder</h3>
              <button type="button" onClick={() => setShowNewFolder(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              autoFocus
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              placeholder="Folder name..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolder(false)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Create Folder
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Rename Dialog */}
      {renameTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Rename item"
            onSubmit={handleRenameSubmit}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 w-full max-w-sm space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Rename {renameTarget.type}</h3>
            <input
              type="text"
              required
              autoFocus
              value={renameDraft}
              onChange={(e) => setRenameDraft(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] cursor-pointer"
              >
                Rename
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Move Dialog */}
      {moveTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <form
            role="dialog"
            aria-modal="true"
            aria-label="Move item to folder"
            onSubmit={handleMoveSubmit}
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 w-full max-w-sm space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Move "{moveTarget.title}"</h3>
            <label className="block text-xs text-slate-600 dark:text-slate-300 space-y-1">
              <span>Destination folder</span>
              <select
                value={moveDestFolderId}
                onChange={(e) => setMoveDestFolderId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
              >
                <option value="">Workspace Root</option>
                {activeFolders
                  .filter((f) => !(moveTarget.type === 'folder' && f.id === moveTarget.id))
                  .map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name}
                    </option>
                  ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMoveTarget(null)}
                className="px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] cursor-pointer"
              >
                Move Here
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
