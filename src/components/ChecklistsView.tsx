import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  GripVertical,
  ListChecks,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  calculateChecklistProgress,
  formatRelativeTime,
  generateSafeId,
  reorderList,
} from '../utils/workspaceLogic';

export function ChecklistsView() {
  const { checklists, createChecklist, updateChecklist, trashChecklist } = useWorkspace();

  const activeLists = useMemo(
    () => checklists.filter((c) => !c.trashed).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [checklists]
  );

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [newListTitle, setNewListTitle] = useState('');
  const [newListDesc, setNewListDesc] = useState('');
  const [newItemText, setNewItemText] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const currentList = useMemo(
    () => activeLists.find((l) => l.id === selectedId) || activeLists[0] || null,
    [activeLists, selectedId]
  );

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newListTitle.trim()) return;
    const id = await createChecklist(newListTitle.trim(), newListDesc.trim());
    setNewListTitle('');
    setNewListDesc('');
    setSelectedId(id);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentList || !newItemText.trim()) return;
    await updateChecklist(currentList.id, {
      items: [
        ...currentList.items,
        { id: generateSafeId('itm'), text: newItemText.trim(), done: false },
      ],
    });
    setNewItemText('');
  };

  const handleToggleItem = async (itemId: string) => {
    if (!currentList) return;
    await updateChecklist(currentList.id, {
      items: currentList.items.map((item) =>
        item.id === itemId ? { ...item, done: !item.done } : item
      ),
    });
  };

  const handleRemoveItem = async (itemId: string) => {
    if (!currentList) return;
    await updateChecklist(currentList.id, {
      items: currentList.items.filter((item) => item.id !== itemId),
    });
  };

  const handleReorder = async (fromIdx: number, toIdx: number) => {
    if (!currentList || fromIdx === toIdx) return;
    await updateChecklist(currentList.id, {
      items: reorderList(currentList.items, fromIdx, toIdx),
    });
  };

  const progress = currentList
    ? calculateChecklistProgress(currentList.items)
    : { completed: 0, total: 0, percentage: 0 };

  return (
    <div className="max-w-6xl mx-auto flex flex-col lg:flex-row gap-6">
      {/* Checklists Rail */}
      <aside className="w-full lg:w-72 shrink-0 space-y-4">
        <form
          onSubmit={handleCreateList}
          className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
        >
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
            Create Checklist
          </h2>
          <input
            type="text"
            value={newListTitle}
            onChange={(e) => setNewListTitle(e.target.value)}
            placeholder="Checklist title (e.g. Travel Packing)"
            aria-label="New checklist title"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <input
            type="text"
            value={newListDesc}
            onChange={(e) => setNewListDesc(e.target.value)}
            placeholder="Optional description..."
            aria-label="New checklist description"
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
          />
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Create Checklist
          </button>
        </form>

        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-2 space-y-1">
          {activeLists.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8 px-3">
              No checklists saved yet.
            </p>
          ) : (
            activeLists.map((list) => {
              const p = calculateChecklistProgress(list.items);
              const isSelected = currentList?.id === list.id;
              return (
                <button
                  key={list.id}
                  type="button"
                  onClick={() => setSelectedId(list.id)}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{list.title}</span>
                    <span className="text-xs font-mono-tabular text-slate-400 shrink-0">
                      {p.percentage}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-2">
                    <div
                      className="h-full bg-[var(--accent-primary)] transition-all"
                      style={{ width: `${p.percentage}%` }}
                    />
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Active Checklist Workspace */}
      <div className="flex-1 min-w-0">
        {!currentList ? (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
            <ListChecks className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
            <h3 className="font-display text-lg font-semibold mb-1">Build your first checklist</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              Create reusable checklists for launches, groceries, packing, or daily routines with live progress tracking and drag-and-drop ordering.
            </p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div className="flex-1 min-w-[200px] space-y-1">
                <input
                  type="text"
                  value={currentList.title}
                  onChange={(e) => void updateChecklist(currentList.id, { title: e.target.value })}
                  aria-label="Checklist title"
                  className="font-display text-xl font-bold bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none w-full"
                />
                <input
                  type="text"
                  value={currentList.description}
                  onChange={(e) =>
                    void updateChecklist(currentList.id, { description: e.target.value })
                  }
                  placeholder="Add a short description..."
                  aria-label="Checklist description"
                  className="text-xs bg-transparent text-slate-500 dark:text-slate-400 focus:outline-none w-full"
                />
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    void updateChecklist(currentList.id, { starred: !currentList.starred })
                  }
                  aria-label={currentList.starred ? 'Unstar checklist' : 'Star checklist'}
                  className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Star
                    className={`w-4 h-4 ${
                      currentList.starred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => void trashChecklist(currentList.id, true)}
                  aria-label="Move checklist to trash"
                  className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Completion Progress */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {progress.completed} of {progress.total} completed
                </span>
                <span className="font-mono-tabular font-semibold text-[var(--accent-primary)]">
                  {progress.percentage}%
                </span>
              </div>
              <div className="w-full h-2.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--accent-primary)] transition-all duration-200"
                  style={{ width: `${progress.percentage}%` }}
                />
              </div>
            </div>

            {/* Add New Item */}
            <form onSubmit={handleAddItem} className="flex items-center gap-2">
              <input
                type="text"
                value={newItemText}
                onChange={(e) => setNewItemText(e.target.value)}
                placeholder="Add a checklist item..."
                aria-label="New checklist item"
                className="flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Add Item
              </button>
            </form>

            {/* Reorderable Checklist Items */}
            {currentList.items.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
                No items yet. Add your first item above.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {currentList.items.map((item, idx) => (
                  <li
                    key={item.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (dragIndex !== null && dragIndex !== idx) {
                        void handleReorder(dragIndex, idx);
                      }
                      setDragIndex(null);
                    }}
                    className="py-2.5 flex items-center justify-between gap-3 group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span
                        className="text-slate-300 dark:text-slate-600 cursor-grab active:cursor-grabbing"
                        aria-hidden="true"
                      >
                        <GripVertical className="w-4 h-4" />
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleToggleItem(item.id)}
                        aria-label={item.done ? `Uncheck ${item.text}` : `Check ${item.text}`}
                        className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                          item.done
                            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                            : 'border-slate-300 dark:border-slate-600 hover:border-[var(--accent-primary)]'
                        }`}
                      >
                        {item.done && <Check className="w-3.5 h-3.5" />}
                      </button>
                      <span
                        className={`text-sm break-words ${
                          item.done
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {item.text}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => void handleReorder(idx, idx - 1)}
                        aria-label={`Move "${item.text}" up`}
                        className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === currentList.items.length - 1}
                        onClick={() => void handleReorder(idx, idx + 1)}
                        aria-label={`Move "${item.text}" down`}
                        className="p-1.5 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRemoveItem(item.id)}
                        aria-label={`Remove "${item.text}"`}
                        className="p-1.5 rounded text-slate-400 hover:text-red-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <p className="text-xs text-slate-400 tabular-nums pt-2">
              Last saved: {formatRelativeTime(currentList.updatedAtMs)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
