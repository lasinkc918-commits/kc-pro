import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Check,
  ListChecks,
  Pin,
  Plus,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { ChecklistEntry, NoteColor, NoteItem } from '../types/workspace';
import { formatRelativeTime, generateSafeId } from '../utils/workspaceLogic';

const NOTE_PALETTE: { id: NoteColor; label: string; cardClass: string; swatchClass: string }[] = [
  {
    id: 'default',
    label: 'Default',
    cardClass: 'bg-white dark:bg-[#111827] border-slate-200 dark:border-slate-800',
    swatchClass: 'bg-white border-slate-300',
  },
  {
    id: 'sand',
    label: 'Sand',
    cardClass: 'bg-[#FEFCE8] dark:bg-[#2A2616] border-[#FDE68A] dark:border-[#4D421C]',
    swatchClass: 'bg-[#FEF08A] border-[#EAB308]',
  },
  {
    id: 'sage',
    label: 'Sage',
    cardClass: 'bg-[#F0FDF4] dark:bg-[#13291E] border-[#BBF7D0] dark:border-[#1E4B32]',
    swatchClass: 'bg-[#BBF7D0] border-[#22C55E]',
  },
  {
    id: 'sky',
    label: 'Sky',
    cardClass: 'bg-[#EFF6FF] dark:bg-[#142238] border-[#BFDBFE] dark:border-[#1E3A63]',
    swatchClass: 'bg-[#BFDBFE] border-[#3B82F6]',
  },
  {
    id: 'lavender',
    label: 'Lavender',
    cardClass: 'bg-[#F5F3FF] dark:bg-[#211A36] border-[#DDD6FE] dark:border-[#3D2E6B]',
    swatchClass: 'bg-[#DDD6FE] border-[#8B5CF6]',
  },
  {
    id: 'rose',
    label: 'Rose',
    cardClass: 'bg-[#FFF1F2] dark:bg-[#311720] border-[#FECDD3] dark:border-[#5C2336]',
    swatchClass: 'bg-[#FECDD3] border-[#F43F5E]',
  },
];

function getNoteSurface(color: NoteColor) {
  return NOTE_PALETTE.find((p) => p.id === color)?.cardClass || NOTE_PALETTE[0].cardClass;
}

export function NotesView() {
  const { notes, createNote, updateNote, trashNote } = useWorkspace();

  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');

  // Quick composer state
  const [composeTitle, setComposeTitle] = useState('');
  const [composeContent, setComposeContent] = useState('');
  const [composeColor, setComposeColor] = useState<NoteColor>('default');
  const [composePinned, setComposePinned] = useState(false);
  const [composeChecklistMode, setComposeChecklistMode] = useState(false);
  const [composeItems, setComposeItems] = useState<ChecklistEntry[]>([]);
  const [newCheckItemText, setNewCheckItemText] = useState('');

  // Active editor modal for editing an existing note (with debounced local drafts)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editTitleDraft, setEditTitleDraft] = useState('');
  const [editContentDraft, setEditContentDraft] = useState('');
  const [editItemDraft, setEditItemDraft] = useState('');
  const noteSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingNoteRef = useRef<{ id: string; title: string; content: string } | null>(null);

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) || null,
    [notes, editingNoteId]
  );

  const flushNoteSave = useCallback(async () => {
    if (noteSaveTimerRef.current) {
      clearTimeout(noteSaveTimerRef.current);
      noteSaveTimerRef.current = null;
    }
    const pending = pendingNoteRef.current;
    if (!pending) return;
    pendingNoteRef.current = null;
    await updateNote(pending.id, { title: pending.title, content: pending.content });
  }, [updateNote]);

  const openNoteEditor = (note: NoteItem) => {
    setEditingNoteId(note.id);
    setEditTitleDraft(note.title);
    setEditContentDraft(note.content);
    setEditItemDraft('');
  };

  const closeNoteEditor = async () => {
    await flushNoteSave();
    setEditingNoteId(null);
  };

  const scheduleNoteDraftSave = (id: string, title: string, content: string) => {
    pendingNoteRef.current = { id, title, content };
    if (noteSaveTimerRef.current) clearTimeout(noteSaveTimerRef.current);
    noteSaveTimerRef.current = setTimeout(() => {
      void flushNoteSave();
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (pendingNoteRef.current) void flushNoteSave();
    };
  }, [flushNoteSave]);

  const visibleNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes
      .filter((n) => !n.trashed && (tab === 'archived' ? n.archived : !n.archived))
      .filter((n) => {
        if (!q) return true;
        const checklistText = n.checklist.map((c) => c.text).join(' ');
        return `${n.title} ${n.content} ${checklistText}`.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAtMs - a.updatedAtMs);
  }, [notes, tab, searchQuery]);

  const pinnedNotes = useMemo(() => visibleNotes.filter((n) => n.pinned), [visibleNotes]);
  const otherNotes = useMemo(() => visibleNotes.filter((n) => !n.pinned), [visibleNotes]);

  const handleAddComposeCheckItem = () => {
    if (!newCheckItemText.trim()) return;
    setComposeItems((prev) => [
      ...prev,
      { id: generateSafeId('chk'), text: newCheckItemText.trim(), done: false },
    ]);
    setNewCheckItemText('');
  };

  const handleCreateNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTitle.trim() && !composeContent.trim() && composeItems.length === 0) return;
    await createNote({
      title: composeTitle.trim(),
      content: composeContent.trim(),
      color: composeColor,
      pinned: composePinned,
      checklist: composeItems,
    });
    setComposeTitle('');
    setComposeContent('');
    setComposeColor('default');
    setComposePinned(false);
    setComposeChecklistMode(false);
    setComposeItems([]);
    setNewCheckItemText('');
  };

  const renderNoteCard = (note: NoteItem) => (
    <article
      key={note.id}
      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-xs ${getNoteSurface(
        note.color
      )}`}
    >
      <div onClick={() => openNoteEditor(note)} className="cursor-pointer space-y-2">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 break-words">
            {note.title || 'Untitled Note'}
          </h3>
          {note.pinned && <Pin className="w-3.5 h-3.5 text-slate-500 shrink-0 mt-0.5" />}
        </div>

        {note.content && (
          <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap line-clamp-6 leading-relaxed">
            {note.content}
          </p>
        )}

        {note.checklist.length > 0 && (
          <ul className="space-y-1.5 pt-1">
            {note.checklist.slice(0, 6).map((item) => (
              <li key={item.id} className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const nextList = note.checklist.map((c) =>
                      c.id === item.id ? { ...c, done: !c.done } : c
                    );
                    void updateNote(note.id, { checklist: nextList });
                  }}
                  aria-label={`Toggle ${item.text}`}
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 cursor-pointer ${
                    item.done
                      ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                      : 'border-slate-400/70'
                  }`}
                >
                  {item.done && <Check className="w-3 h-3" />}
                </button>
                <span className={item.done ? 'line-through text-slate-400' : 'text-slate-700 dark:text-slate-200'}>
                  {item.text}
                </span>
              </li>
            ))}
            {note.checklist.length > 6 && (
              <li className="text-[11px] text-slate-400">+{note.checklist.length - 6} more items</li>
            )}
          </ul>
        )}
      </div>

      {/* Note Actions */}
      <div className="pt-2 border-t border-slate-900/5 dark:border-white/5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {NOTE_PALETTE.map((swatch) => (
            <button
              key={swatch.id}
              type="button"
              onClick={() => updateNote(note.id, { color: swatch.id })}
              aria-label={`Set note color ${swatch.label}`}
              className={`w-3.5 h-3.5 rounded-full border cursor-pointer ${swatch.swatchClass} ${
                note.color === swatch.id ? 'ring-2 ring-offset-1 ring-slate-500' : ''
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => updateNote(note.id, { pinned: !note.pinned })}
            aria-label={note.pinned ? 'Unpin note' : 'Pin note'}
            title={note.pinned ? 'Unpin' : 'Pin'}
            className={`p-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer ${
              note.pinned ? 'text-[var(--accent-primary)]' : 'text-slate-500'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => updateNote(note.id, { starred: !note.starred })}
            aria-label={note.starred ? 'Unstar note' : 'Star note'}
            className="p-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <Star
              className={`w-3.5 h-3.5 ${
                note.starred ? 'text-amber-500 fill-amber-500' : 'text-slate-500'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={() => updateNote(note.id, { archived: !note.archived })}
            aria-label={note.archived ? 'Restore from archive' : 'Archive note'}
            title={note.archived ? 'Unarchive' : 'Archive'}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
          >
            {note.archived ? (
              <ArchiveRestore className="w-3.5 h-3.5" />
            ) : (
              <Archive className="w-3.5 h-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => trashNote(note.id, true)}
            aria-label="Delete note"
            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-500/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </article>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex p-0.5 bg-slate-200/70 dark:bg-slate-800 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setTab('active')}
            className={`px-3.5 py-1.5 rounded-md font-medium cursor-pointer ${
              tab === 'active'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Notes
          </button>
          <button
            type="button"
            onClick={() => setTab('archived')}
            className={`px-3.5 py-1.5 rounded-md font-medium cursor-pointer ${
              tab === 'archived'
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Archived
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notes..."
            aria-label="Search notes"
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111827] focus:outline-none focus:border-[var(--accent-primary)]"
          />
        </div>
      </div>

      {/* Quick Compose Box (Visible in Active Tab) */}
      {tab === 'active' && (
        <form
          onSubmit={handleCreateNote}
          className={`rounded-xl border p-4 space-y-3 transition-colors ${getNoteSurface(composeColor)}`}
        >
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={composeTitle}
              onChange={(e) => setComposeTitle(e.target.value)}
              placeholder="Note title..."
              aria-label="New note title"
              className="flex-1 bg-transparent font-display text-sm font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setComposePinned((p) => !p)}
              aria-label={composePinned ? 'Unpin new note' : 'Pin new note'}
              className={`p-1.5 rounded-lg cursor-pointer ${
                composePinned ? 'text-[var(--accent-primary)] bg-[var(--accent-soft)]' : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Pin className="w-4 h-4" />
            </button>
          </div>

          <textarea
            rows={2}
            value={composeContent}
            onChange={(e) => setComposeContent(e.target.value)}
            placeholder="Take a note..."
            aria-label="New note content"
            className="w-full bg-transparent text-sm text-slate-700 dark:text-slate-200 placeholder:text-slate-400 focus:outline-none resize-none"
          />

          {composeChecklistMode && (
            <div className="space-y-2 pt-2 border-t border-slate-900/5 dark:border-white/5">
              {composeItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 text-xs">
                  <span>• {item.text}</span>
                  <button
                    type="button"
                    onClick={() => setComposeItems((prev) => prev.filter((c) => c.id !== item.id))}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newCheckItemText}
                  onChange={(e) => setNewCheckItemText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddComposeCheckItem();
                    }
                  }}
                  placeholder="Add checklist item..."
                  className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/60"
                />
                <button
                  type="button"
                  onClick={handleAddComposeCheckItem}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Add item
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-900/5 dark:border-white/5">
            <div className="flex items-center gap-2">
              {NOTE_PALETTE.map((swatch) => (
                <button
                  key={swatch.id}
                  type="button"
                  onClick={() => setComposeColor(swatch.id)}
                  aria-label={`Color ${swatch.label}`}
                  className={`w-4 h-4 rounded-full border cursor-pointer ${swatch.swatchClass} ${
                    composeColor === swatch.id ? 'ring-2 ring-offset-1 ring-slate-500' : ''
                  }`}
                />
              ))}
              <button
                type="button"
                onClick={() => setComposeChecklistMode((v) => !v)}
                className={`ml-2 inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium cursor-pointer ${
                  composeChecklistMode
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-900/5 dark:hover:bg-white/10'
                }`}
              >
                <ListChecks className="w-3.5 h-3.5" />
                Checklist
              </button>
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Save Note
            </button>
          </div>
        </form>
      )}

      {/* Notes Grid */}
      {visibleNotes.length === 0 ? (
        <div className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {tab === 'archived'
              ? 'No archived notes yet.'
              : searchQuery
              ? 'No notes match your search.'
              : 'Your notes board is clean. Capture ideas, quick snippets, or mini checklists above.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {pinnedNotes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Pinned</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {pinnedNotes.map(renderNoteCard)}
              </div>
            </section>
          )}
          {otherNotes.length > 0 && (
            <section className="space-y-3">
              {pinnedNotes.length > 0 && (
                <h2 className="text-xs font-semibold text-slate-500 dark:text-slate-400">Others</h2>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {otherNotes.map(renderNoteCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Live Auto-Saving Note Editor Modal */}
      {editingNote && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit note"
            className={`w-full max-w-lg rounded-xl border p-6 space-y-4 shadow-xl ${getNoteSurface(
              editingNote.color
            )}`}
          >
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={editTitleDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  setEditTitleDraft(val);
                  scheduleNoteDraftSave(editingNote.id, val, editContentDraft);
                }}
                placeholder="Note title"
                className="flex-1 bg-transparent font-display text-lg font-semibold focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void closeNoteEditor()}
                aria-label="Close note editor"
                className="p-1.5 rounded-lg hover:bg-slate-900/5 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <textarea
              rows={6}
              value={editContentDraft}
              onChange={(e) => {
                const val = e.target.value;
                setEditContentDraft(val);
                scheduleNoteDraftSave(editingNote.id, editTitleDraft, val);
              }}
              placeholder="Write your note..."
              className="w-full bg-transparent text-sm leading-relaxed focus:outline-none resize-y"
            />

            <div className="space-y-2 pt-2 border-t border-slate-900/10 dark:border-white/10">
              <p className="text-xs font-medium text-slate-500">Checklist items</p>
              {editingNote.checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2 text-sm">
                  <button
                    type="button"
                    onClick={() => {
                      const next = editingNote.checklist.map((c) =>
                        c.id === item.id ? { ...c, done: !c.done } : c
                      );
                      void updateNote(editingNote.id, { checklist: next });
                    }}
                    className={`w-4 h-4 rounded border flex items-center justify-center cursor-pointer ${
                      item.done
                        ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)] text-white'
                        : 'border-slate-400'
                    }`}
                  >
                    {item.done && <Check className="w-3 h-3" />}
                  </button>
                  <span className={`flex-1 ${item.done ? 'line-through text-slate-400' : ''}`}>
                    {item.text}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = editingNote.checklist.filter((c) => c.id !== item.id);
                      void updateNote(editingNote.id, { checklist: next });
                    }}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={editItemDraft}
                  onChange={(e) => setEditItemDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && editItemDraft.trim()) {
                      e.preventDefault();
                      void updateNote(editingNote.id, {
                        checklist: [
                          ...editingNote.checklist,
                          { id: generateSafeId('chk'), text: editItemDraft.trim(), done: false },
                        ],
                      });
                      setEditItemDraft('');
                    }
                  }}
                  placeholder="Add checklist item..."
                  className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-300/70 dark:border-slate-700 bg-white/70 dark:bg-slate-900/60"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!editItemDraft.trim()) return;
                    void updateNote(editingNote.id, {
                      checklist: [
                        ...editingNote.checklist,
                        { id: generateSafeId('chk'), text: editItemDraft.trim(), done: false },
                      ],
                    });
                    setEditItemDraft('');
                  }}
                  className="px-3 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] cursor-pointer"
                >
                  Add
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 text-xs text-slate-400 tabular-nums">
              <span>Auto-saved · {formatRelativeTime(editingNote.updatedAtMs)}</span>
              <button
                type="button"
                onClick={() => void closeNoteEditor()}
                className="px-3.5 py-1.5 rounded-lg font-medium text-slate-700 dark:text-slate-200 bg-slate-900/5 dark:bg-white/10 cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
