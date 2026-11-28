import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Clipboard,
  Copy,
  Download,
  FilePlus2,
  FileText,
  Highlighter,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Palette,
  Printer,
  Redo2,
  Scissors,
  Search,
  Star,
  Strikethrough,
  Table2,
  Trash2,
  Underline,
  Undo2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { DocMargins, DocPageSize } from '../types/workspace';
import { exportDocumentToDocx, exportDocumentToPdf } from '../utils/exporters';
import { countHtmlWords, formatRelativeTime } from '../utils/workspaceLogic';

interface DocumentsViewProps {
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
}

const FONT_FAMILIES = [
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'Plus Jakarta Sans', value: '"Plus Jakarta Sans", sans-serif' },
  { label: 'Georgia Serif', value: 'Georgia, serif' },
  { label: 'Times New Roman', value: '"Times New Roman", serif' },
  { label: 'JetBrains Mono', value: '"JetBrains Mono", monospace' },
];

const FONT_SIZES = [
  { label: '10pt', cmdVal: '2' },
  { label: '12pt', cmdVal: '3' },
  { label: '14pt', cmdVal: '4' },
  { label: '18pt', cmdVal: '5' },
  { label: '24pt', cmdVal: '6' },
  { label: '32pt', cmdVal: '7' },
];

const PAGE_WIDTH_CLASS: Record<DocPageSize, string> = {
  letter: 'max-w-[816px]',
  a4: 'max-w-[794px]',
  wide: 'max-w-[1040px]',
};

const MARGIN_CLASS: Record<DocMargins, string> = {
  normal: 'px-8 py-10 sm:px-16 sm:py-14',
  narrow: 'px-5 py-7 sm:px-9 sm:py-9',
  wide: 'px-10 py-12 sm:px-24 sm:py-16',
};

function sanitizeDocHtml(raw: string): string {
  return DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: [
      'p', 'br', 'div', 'span', 'strong', 'b', 'em', 'i', 'u', 's', 'strike',
      'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'table', 'thead', 'tbody', 'tr', 'th', 'td',
      'img', 'blockquote', 'hr', 'font',
    ],
    ALLOWED_ATTR: ['style', 'color', 'face', 'size', 'src', 'alt', 'colspan', 'rowspan', 'align'],
  });
}

export function DocumentsView({ selectedId, onSelectId }: DocumentsViewProps) {
  const {
    documents,
    createDocument,
    updateDocumentContent,
    updateDocumentMeta,
    duplicateDocument,
    trashDocument,
  } = useWorkspace();

  const activeDocs = useMemo(
    () => documents.filter((d) => !d.trashed).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [documents]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [titleDraft, setTitleDraft] = useState('');
  const [pageSize, setPageSize] = useState<DocPageSize>('letter');
  const [margins, setMargins] = useState<DocMargins>('normal');
  const [wordStats, setWordStats] = useState({ words: 0, chars: 0 });
  const [showTableModal, setShowTableModal] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [showImageModal, setShowImageModal] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [textColor, setTextColor] = useState('#111827');
  const [highlightColor, setHighlightColor] = useState('#FEF08A');
  const [exporting, setExporting] = useState(false);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const loadedDocIdRef = useRef<string | null>(null);
  const pendingPayloadRef = useRef<{
    id: string;
    title: string;
    content: string;
    pageSize: DocPageSize;
    margins: DocMargins;
  } | null>(null);

  const filteredDocs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeDocs;
    return activeDocs.filter((d) => d.title.toLowerCase().includes(q));
  }, [activeDocs, searchQuery]);

  const currentDoc = useMemo(
    () => activeDocs.find((d) => d.id === selectedId) || activeDocs[0] || null,
    [activeDocs, selectedId]
  );

  useEffect(() => {
    if (!selectedId && activeDocs.length > 0) {
      onSelectId(activeDocs[0].id);
    }
  }, [selectedId, activeDocs, onSelectId]);

  const flushPendingSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingPayloadRef.current;
    if (!pending) return;
    pendingPayloadRef.current = null;
    await updateDocumentContent(pending.id, {
      title: pending.title.trim() || 'Untitled Document',
      content: sanitizeDocHtml(pending.content),
      pageSize: pending.pageSize,
      margins: pending.margins,
    });
  }, [updateDocumentContent]);

  // Flush before unmount, tab hide, or browser refresh/unload
  useEffect(() => {
    const handleUnload = () => {
      if (pendingPayloadRef.current) {
        void flushPendingSave();
      }
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && pendingPayloadRef.current) {
        void flushPendingSave();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (pendingPayloadRef.current) {
        void flushPendingSave();
      }
    };
  }, [flushPendingSave]);

  // Load selected document into editor DOM when ID changes
  useEffect(() => {
    if (!currentDoc) {
      loadedDocIdRef.current = null;
      return;
    }
    if (loadedDocIdRef.current !== currentDoc.id) {
      if (pendingPayloadRef.current && pendingPayloadRef.current.id !== currentDoc.id) {
        void flushPendingSave();
      }
      loadedDocIdRef.current = currentDoc.id;
      setTitleDraft(currentDoc.title);
      setPageSize(currentDoc.pageSize);
      setMargins(currentDoc.margins);
      const safeHtml = sanitizeDocHtml(currentDoc.content || '<p></p>');
      if (editorRef.current) {
        editorRef.current.innerHTML = safeHtml;
      }
      setWordStats(countHtmlWords(safeHtml));
    }
  }, [currentDoc, flushPendingSave]);

  const scheduleAutosave = useCallback(
    (overrides?: { title?: string; content?: string; pageSize?: DocPageSize; margins?: DocMargins }) => {
      if (!currentDoc) return;
      const html = overrides?.content ?? editorRef.current?.innerHTML ?? '';
      const nextPayload = {
        id: currentDoc.id,
        title: overrides?.title ?? titleDraft,
        content: html,
        pageSize: overrides?.pageSize ?? pageSize,
        margins: overrides?.margins ?? margins,
      };
      pendingPayloadRef.current = nextPayload;
      setWordStats(countHtmlWords(html));

      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushPendingSave();
      }, 750);
    },
    [currentDoc, titleDraft, pageSize, margins, flushPendingSave]
  );

  const execFormat = (command: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, value);
    scheduleAutosave();
  };

  const handleClipboardAction = async (action: 'copy' | 'cut' | 'paste') => {
    editorRef.current?.focus();
    if (action === 'paste') {
      try {
        const text = await navigator.clipboard.readText();
        if (text) {
          document.execCommand('insertText', false, text);
          scheduleAutosave();
        }
      } catch {
        document.execCommand('paste');
      }
    } else {
      document.execCommand(action);
      if (action === 'cut') scheduleAutosave();
    }
  };

  const handleInsertTable = () => {
    const r = Math.max(1, Math.min(20, tableRows));
    const c = Math.max(1, Math.min(10, tableCols));
    let html = '<table><thead><tr>';
    for (let j = 0; j < c; j++) html += `<th>Header ${j + 1}</th>`;
    html += '</tr></thead><tbody>';
    for (let i = 1; i < r; i++) {
      html += '<tr>';
      for (let j = 0; j < c; j++) html += '<td>&nbsp;</td>';
      html += '</tr>';
    }
    html += '</tbody></table><p></p>';
    execFormat('insertHTML', html);
    setShowTableModal(false);
  };

  const handleInsertImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!/^https?:\/\//i.test(trimmed) && !/^data:image\//i.test(trimmed)) return;
    const img = document.createElement('img');
    img.src = trimmed;
    img.alt = 'Document image';
    execFormat('insertHTML', img.outerHTML + '<p></p>');
    setImageUrlInput('');
    setShowImageModal(false);
  };

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl && dataUrl.length < 220_000) {
        execFormat('insertHTML', `<img src="${dataUrl}" alt="${file.name.replace(/"/g, '')}" /><p></p>`);
        setShowImageModal(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateNewDoc = async () => {
    await flushPendingSave();
    const id = await createDocument('Untitled Document');
    onSelectId(id);
  };

  const handleDuplicate = async () => {
    if (!currentDoc) return;
    await flushPendingSave();
    const copyId = await duplicateDocument({
      ...currentDoc,
      title: titleDraft || currentDoc.title,
      content: editorRef.current?.innerHTML ?? currentDoc.content,
      pageSize,
      margins,
    });
    onSelectId(copyId);
  };

  const handleDeleteCurrent = async () => {
    if (!currentDoc) return;
    const remaining = activeDocs.filter((d) => d.id !== currentDoc.id);
    pendingPayloadRef.current = null;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    await trashDocument(currentDoc.id, true);
    onSelectId(remaining[0]?.id || null);
  };

  const handleExportPdf = () => {
    if (!currentDoc) return;
    exportDocumentToPdf({
      ...currentDoc,
      title: titleDraft || currentDoc.title,
      content: editorRef.current?.innerHTML ?? currentDoc.content,
      pageSize,
      margins,
    });
  };

  const handleExportDocx = async () => {
    if (!currentDoc) return;
    setExporting(true);
    try {
      await exportDocumentToDocx({
        ...currentDoc,
        title: titleDraft || currentDoc.title,
        content: editorRef.current?.innerHTML ?? currentDoc.content,
        pageSize,
        margins,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-5 min-h-[calc(100vh-7.5rem)]">
      {/* Document List Rail */}
      <aside className="no-print w-full lg:w-68 shrink-0 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col max-h-[340px] lg:max-h-[calc(100vh-7.5rem)]">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            onClick={handleCreateNewDoc}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            New Document
          </button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              aria-label="Search documents"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredDocs.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {searchQuery ? 'No matching documents.' : 'No documents created yet.'}
              </p>
            </div>
          ) : (
            filteredDocs.map((docItem) => {
              const isSelected = currentDoc?.id === docItem.id;
              return (
                <button
                  key={docItem.id}
                  type="button"
                  onClick={async () => {
                    await flushPendingSave();
                    onSelectId(docItem.id);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{docItem.title}</span>
                    {docItem.starred && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {formatRelativeTime(docItem.updatedAtMs)}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Editor Workspace */}
      <div className="flex-1 min-w-0 flex flex-col gap-4">
        {!currentDoc ? (
          <div className="flex-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center p-10 text-center">
            <FileText className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100 mb-1">
              Create your first document
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">
              Write notes, reports, and specs with rich formatting, tables, page layout controls, and instant PDF or DOCX export.
            </p>
            <button
              type="button"
              onClick={handleCreateNewDoc}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              Create Blank Document
            </button>
          </div>
        ) : (
          <>
            {/* Top Document Header & Export Actions */}
            <div className="no-print bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => {
                      setTitleDraft(e.target.value);
                      scheduleAutosave({ title: e.target.value });
                    }}
                    onBlur={() => void flushPendingSave()}
                    aria-label="Document title"
                    placeholder="Untitled Document"
                    className="font-display text-base sm:text-lg font-semibold bg-transparent text-slate-900 dark:text-slate-100 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[var(--accent-primary)] rounded-lg px-2 py-1 flex-1 min-w-0 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateDocumentMeta(currentDoc.id, { starred: !currentDoc.starred })}
                    aria-label={currentDoc.starred ? 'Remove star from document' : 'Star document'}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        currentDoc.starred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleExportDocx}
                    disabled={exporting}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    {exporting ? 'Exporting...' : 'DOCX'}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    Print
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrent}
                    aria-label="Move document to trash"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center gap-1 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => execFormat('undo')}
                  aria-label="Undo"
                  title="Undo"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('redo')}
                  aria-label="Redo"
                  title="Redo"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => void handleClipboardAction('cut')}
                  aria-label="Cut"
                  title="Cut"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Scissors className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleClipboardAction('copy')}
                  aria-label="Copy"
                  title="Copy"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleClipboardAction('paste')}
                  aria-label="Paste"
                  title="Paste"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Clipboard className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Heading / Paragraph Block */}
                <select
                  aria-label="Text style"
                  defaultValue="p"
                  onChange={(e) => execFormat('formatBlock', e.target.value)}
                  className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="p">Paragraph</option>
                  <option value="h1">Heading 1</option>
                  <option value="h2">Heading 2</option>
                  <option value="h3">Heading 3</option>
                </select>

                {/* Font Family */}
                <select
                  aria-label="Font family"
                  defaultValue={FONT_FAMILIES[0].value}
                  onChange={(e) => execFormat('fontName', e.target.value)}
                  className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {FONT_FAMILIES.map((f) => (
                    <option key={f.label} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>

                {/* Font Size */}
                <select
                  aria-label="Font size"
                  defaultValue="3"
                  onChange={(e) => execFormat('fontSize', e.target.value)}
                  className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  {FONT_SIZES.map((s) => (
                    <option key={s.label} value={s.cmdVal}>
                      {s.label}
                    </option>
                  ))}
                </select>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => execFormat('bold')}
                  aria-label="Bold"
                  title="Bold"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('italic')}
                  aria-label="Italic"
                  title="Italic"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Italic className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('underline')}
                  aria-label="Underline"
                  title="Underline"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Underline className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('strikeThrough')}
                  aria-label="Strikethrough"
                  title="Strikethrough"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Strikethrough className="w-4 h-4" />
                </button>

                {/* Text Color & Highlight */}
                <label
                  className="inline-flex items-center gap-1 p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Text color"
                >
                  <Palette className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                  <input
                    type="color"
                    aria-label="Text color"
                    value={textColor}
                    onChange={(e) => {
                      setTextColor(e.target.value);
                      execFormat('foreColor', e.target.value);
                    }}
                    className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
                  />
                </label>

                <label
                  className="inline-flex items-center gap-1 p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  title="Highlight color"
                >
                  <Highlighter className="w-4 h-4 text-slate-700 dark:text-slate-200" />
                  <input
                    type="color"
                    aria-label="Highlight color"
                    value={highlightColor}
                    onChange={(e) => {
                      setHighlightColor(e.target.value);
                      execFormat('hiliteColor', e.target.value);
                    }}
                    className="w-4 h-4 border-0 p-0 bg-transparent cursor-pointer"
                  />
                </label>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Alignment */}
                <button
                  type="button"
                  onClick={() => execFormat('justifyLeft')}
                  aria-label="Align left"
                  title="Align left"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <AlignLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('justifyCenter')}
                  aria-label="Align center"
                  title="Align center"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <AlignCenter className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('justifyRight')}
                  aria-label="Align right"
                  title="Align right"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <AlignRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('justifyFull')}
                  aria-label="Justify"
                  title="Justify"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <AlignJustify className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Lists, Table, Image */}
                <button
                  type="button"
                  onClick={() => execFormat('insertUnorderedList')}
                  aria-label="Bulleted list"
                  title="Bulleted list"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => execFormat('insertOrderedList')}
                  aria-label="Numbered list"
                  title="Numbered list"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ListOrdered className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowTableModal(true)}
                  aria-label="Insert table"
                  title="Insert table"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Table2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowImageModal(true)}
                  aria-label="Insert image"
                  title="Insert image"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <ImageIcon className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Page Layout & Margins */}
                <select
                  aria-label="Page layout"
                  value={pageSize}
                  onChange={(e) => {
                    const next = e.target.value as DocPageSize;
                    setPageSize(next);
                    scheduleAutosave({ pageSize: next });
                  }}
                  className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="letter">Letter</option>
                  <option value="a4">A4</option>
                  <option value="wide">Wide</option>
                </select>
                <select
                  aria-label="Page margins"
                  value={margins}
                  onChange={(e) => {
                    const next = e.target.value as DocMargins;
                    setMargins(next);
                    scheduleAutosave({ margins: next });
                  }}
                  className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <option value="normal">Normal margins</option>
                  <option value="narrow">Narrow margins</option>
                  <option value="wide">Wide margins</option>
                </select>
              </div>
            </div>

            {/* Paper Editing Canvas */}
            <div className="flex-1 overflow-y-auto py-2">
              <div
                className={`print-paper mx-auto w-full ${PAGE_WIDTH_CLASS[pageSize]} min-h-[760px] bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs ${MARGIN_CLASS[margins]}`}
              >
                <div
                  ref={editorRef}
                  contentEditable
                  suppressContentEditableWarning
                  role="textbox"
                  aria-multiline="true"
                  aria-label="Document body editor"
                  onInput={() => scheduleAutosave()}
                  onBlur={() => void flushPendingSave()}
                  className="dayflow-doc-editor min-h-[640px] text-[15px] text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Quiet Document Footer Info */}
            <div className="no-print flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 px-1 tabular-nums">
              <span>
                {wordStats.words} words · {wordStats.chars} characters
              </span>
              <span>Last saved: {formatRelativeTime(currentDoc.updatedAtMs)}</span>
            </div>
          </>
        )}
      </div>

      {/* Insert Table Dialog */}
      {showTableModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Insert table"
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 w-full max-w-xs space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Insert Table</h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <span>Rows</span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={tableRows}
                  onChange={(e) => setTableRows(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </label>
              <label className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <span>Columns</span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={tableCols}
                  onChange={(e) => setTableCols(Number(e.target.value))}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTableModal(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertTable}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Insert
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Insert Image Dialog */}
      {showImageModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 flex items-center justify-center p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Insert image"
            className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-5 w-full max-w-sm space-y-4"
          >
            <h3 className="font-display text-base font-semibold">Insert Image</h3>
            <div className="space-y-3">
              <label className="block text-xs text-slate-600 dark:text-slate-300 space-y-1">
                <span>Image URL (https://...)</span>
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://example.com/photo.jpg"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </label>
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="block text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                  <span>Or upload a compact image (&lt; 200 KB)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileUpload}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-slate-100 dark:file:bg-slate-800 file:text-slate-700 dark:file:text-slate-200"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImageModal(false)}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleInsertImageUrl}
                className="px-3.5 py-1.5 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
              >
                Insert URL
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
