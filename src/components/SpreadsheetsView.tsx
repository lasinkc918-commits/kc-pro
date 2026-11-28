import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  Bold,
  Clipboard,
  Columns3,
  Copy,
  Download,
  FileSpreadsheet,
  Filter,
  Grid2x2,
  Italic,
  Merge,
  Minus,
  PaintBucket,
  Palette,
  Plus,
  Rows3,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CellData, CellMerge } from '../types/workspace';
import {
  exportSpreadsheetToCsv,
  exportSpreadsheetToPdf,
  exportSpreadsheetToXlsx,
} from '../utils/exporters';
import {
  cellKey,
  colIndexToLetter,
  evaluateCellValue,
  findMergeForCell,
  getVisibleRowIndices,
  sortSheetByColumn,
} from '../utils/formulaEngine';
import { formatRelativeTime } from '../utils/workspaceLogic';

interface SpreadsheetsViewProps {
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
}

interface SelectionRange {
  startRow: number;
  startCol: number;
  endRow: number;
  endCol: number;
}

export function SpreadsheetsView({ selectedId, onSelectId }: SpreadsheetsViewProps) {
  const {
    spreadsheets,
    createSpreadsheet,
    updateSpreadsheetData,
    updateSpreadsheetMeta,
    duplicateSpreadsheet,
    trashSpreadsheet,
  } = useWorkspace();

  const activeSheets = useMemo(
    () => spreadsheets.filter((s) => !s.trashed).sort((a, b) => b.updatedAtMs - a.updatedAtMs),
    [spreadsheets]
  );

  const currentSheet = useMemo(
    () => activeSheets.find((s) => s.id === selectedId) || activeSheets[0] || null,
    [activeSheets, selectedId]
  );

  useEffect(() => {
    if (!selectedId && activeSheets.length > 0) {
      onSelectId(activeSheets[0].id);
    }
  }, [selectedId, activeSheets, onSelectId]);

  const [searchList, setSearchList] = useState('');
  const [titleDraft, setTitleDraft] = useState('');
  const [rowCount, setRowCount] = useState(25);
  const [colCount, setColCount] = useState(12);
  const [cells, setCells] = useState<Record<string, CellData>>({});
  const [merges, setMerges] = useState<CellMerge[]>([]);
  const [selection, setSelection] = useState<SelectionRange>({
    startRow: 0,
    startCol: 0,
    endRow: 0,
    endCol: 0,
  });
  const [isSelecting, setIsSelecting] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editBuffer, setEditBuffer] = useState('');
  const [filterQuery, setFilterQuery] = useState('');
  const [filterCol, setFilterCol] = useState<number | null>(null);
  const [copiedGrid, setCopiedGrid] = useState<CellData[][] | null>(null);

  const loadedSheetIdRef = useRef<string | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{
    id: string;
    title: string;
    rowCount: number;
    colCount: number;
    cells: Record<string, CellData>;
    merges: CellMerge[];
  } | null>(null);

  const flushSave = useCallback(async () => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const pending = pendingRef.current;
    if (!pending) return;
    pendingRef.current = null;
    await updateSpreadsheetData(pending.id, {
      title: pending.title.trim() || 'Untitled Spreadsheet',
      rowCount: pending.rowCount,
      colCount: pending.colCount,
      cells: pending.cells,
      merges: pending.merges,
    });
  }, [updateSpreadsheetData]);

  useEffect(() => {
    const handleUnload = () => {
      if (pendingRef.current) void flushSave();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'hidden' && pendingRef.current) {
        void flushSave();
      }
    };
    window.addEventListener('beforeunload', handleUnload);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (pendingRef.current) void flushSave();
    };
  }, [flushSave]);

  useEffect(() => {
    if (!currentSheet) {
      loadedSheetIdRef.current = null;
      return;
    }
    if (loadedSheetIdRef.current !== currentSheet.id) {
      if (pendingRef.current && pendingRef.current.id !== currentSheet.id) {
        void flushSave();
      }
      loadedSheetIdRef.current = currentSheet.id;
      setTitleDraft(currentSheet.title);
      setRowCount(currentSheet.rowCount);
      setColCount(currentSheet.colCount);
      setCells(currentSheet.cells || {});
      setMerges(currentSheet.merges || []);
      setSelection({ startRow: 0, startCol: 0, endRow: 0, endCol: 0 });
      setEditingKey(null);
      setFilterQuery('');
    }
  }, [currentSheet, flushSave]);

  const scheduleSave = useCallback(
    (next: {
      title?: string;
      rowCount?: number;
      colCount?: number;
      cells?: Record<string, CellData>;
      merges?: CellMerge[];
    }) => {
      if (!currentSheet) return;
      pendingRef.current = {
        id: currentSheet.id,
        title: next.title ?? titleDraft,
        rowCount: next.rowCount ?? rowCount,
        colCount: next.colCount ?? colCount,
        cells: next.cells ?? cells,
        merges: next.merges ?? merges,
      };
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        void flushSave();
      }, 650);
    },
    [currentSheet, titleDraft, rowCount, colCount, cells, merges, flushSave]
  );

  const normSelection = useMemo(() => {
    return {
      minR: Math.min(selection.startRow, selection.endRow),
      maxR: Math.max(selection.startRow, selection.endRow),
      minC: Math.min(selection.startCol, selection.endCol),
      maxC: Math.max(selection.startCol, selection.endCol),
    };
  }, [selection]);

  const activeCellKey = cellKey(selection.startRow, selection.startCol);
  const activeCellData = cells[activeCellKey] || { value: '' };

  const visibleRows = useMemo(
    () => getVisibleRowIndices(cells, rowCount, colCount, filterCol, filterQuery),
    [cells, rowCount, colCount, filterCol, filterQuery]
  );

  const commitCellValue = (r: number, c: number, newValue: string) => {
    const k = cellKey(r, c);
    const existing = cells[k] || { value: '' };
    const nextCells = { ...cells, [k]: { ...existing, value: newValue } };
    if (
      newValue === '' &&
      !existing.bg &&
      !existing.color &&
      !existing.bold &&
      !existing.italic &&
      !existing.border
    ) {
      delete nextCells[k];
    }
    setCells(nextCells);
    scheduleSave({ cells: nextCells });
  };

  const applyStyleToSelection = (patch: Partial<CellData>) => {
    const nextCells = { ...cells };
    for (let r = normSelection.minR; r <= normSelection.maxR; r++) {
      for (let c = normSelection.minC; c <= normSelection.maxC; c++) {
        const k = cellKey(r, c);
        const curr = nextCells[k] || { value: '' };
        nextCells[k] = { ...curr, ...patch };
      }
    }
    setCells(nextCells);
    scheduleSave({ cells: nextCells });
  };

  const handleToggleMerge = () => {
    const existingIdx = merges.findIndex(
      (m) =>
        m.startRow === normSelection.minR &&
        m.startCol === normSelection.minC &&
        m.endRow === normSelection.maxR &&
        m.endCol === normSelection.maxC
    );
    let nextMerges: CellMerge[];
    if (existingIdx >= 0) {
      nextMerges = merges.filter((_, idx) => idx !== existingIdx);
    } else {
      if (normSelection.minR === normSelection.maxR && normSelection.minC === normSelection.maxC) {
        // Unmerge if active cell is inside an existing merge
        nextMerges = merges.filter(
          (m) =>
            !(
              selection.startRow >= m.startRow &&
              selection.startRow <= m.endRow &&
              selection.startCol >= m.startCol &&
              selection.startCol <= m.endCol
            )
        );
      } else {
        // Remove overlapping merges first, then add new merge
        const filtered = merges.filter(
          (m) =>
            m.endRow < normSelection.minR ||
            m.startRow > normSelection.maxR ||
            m.endCol < normSelection.minC ||
            m.startCol > normSelection.maxC
        );
        nextMerges = [
          ...filtered,
          {
            startRow: normSelection.minR,
            startCol: normSelection.minC,
            endRow: normSelection.maxR,
            endCol: normSelection.maxC,
          },
        ];
      }
    }
    setMerges(nextMerges);
    scheduleSave({ merges: nextMerges });
  };

  const handleAddRow = () => {
    const nextRows = Math.min(200, rowCount + 1);
    setRowCount(nextRows);
    scheduleSave({ rowCount: nextRows });
  };

  const handleDeleteRow = () => {
    if (rowCount <= 1) return;
    const targetRow = selection.startRow;
    const nextCells: Record<string, CellData> = {};
    for (const [k, v] of Object.entries(cells)) {
      const [rStr, cStr] = k.split('_');
      const r = Number(rStr);
      const c = Number(cStr);
      if (r < targetRow) nextCells[k] = v;
      else if (r > targetRow) nextCells[cellKey(r - 1, c)] = v;
    }
    const nextRows = rowCount - 1;
    setRowCount(nextRows);
    setCells(nextCells);
    setSelection((s) => ({
      ...s,
      startRow: Math.min(s.startRow, nextRows - 1),
      endRow: Math.min(s.endRow, nextRows - 1),
    }));
    scheduleSave({ rowCount: nextRows, cells: nextCells });
  };

  const handleAddCol = () => {
    const nextCols = Math.min(52, colCount + 1);
    setColCount(nextCols);
    scheduleSave({ colCount: nextCols });
  };

  const handleDeleteCol = () => {
    if (colCount <= 1) return;
    const targetCol = selection.startCol;
    const nextCells: Record<string, CellData> = {};
    for (const [k, v] of Object.entries(cells)) {
      const [rStr, cStr] = k.split('_');
      const r = Number(rStr);
      const c = Number(cStr);
      if (c < targetCol) nextCells[k] = v;
      else if (c > targetCol) nextCells[cellKey(r, c - 1)] = v;
    }
    const nextCols = colCount - 1;
    setColCount(nextCols);
    setCells(nextCells);
    setSelection((s) => ({
      ...s,
      startCol: Math.min(s.startCol, nextCols - 1),
      endCol: Math.min(s.endCol, nextCols - 1),
    }));
    scheduleSave({ colCount: nextCols, cells: nextCells });
  };

  const handleSort = (dir: 'asc' | 'desc') => {
    const sorted = sortSheetByColumn(cells, rowCount, colCount, selection.startCol, dir, true);
    setCells(sorted);
    scheduleSave({ cells: sorted });
  };

  const handleCopyCells = async () => {
    const grid: CellData[][] = [];
    const tsvRows: string[] = [];
    for (let r = normSelection.minR; r <= normSelection.maxR; r++) {
      const rowData: CellData[] = [];
      const tsvCols: string[] = [];
      for (let c = normSelection.minC; c <= normSelection.maxC; c++) {
        const data = cells[cellKey(r, c)] || { value: '' };
        rowData.push({ ...data });
        tsvCols.push(data.value);
      }
      grid.push(rowData);
      tsvRows.push(tsvCols.join('\t'));
    }
    setCopiedGrid(grid);
    try {
      await navigator.clipboard.writeText(tsvRows.join('\n'));
    } catch {
      // Fallback internal clipboard still works
    }
  };

  const handlePasteCells = async () => {
    const nextCells = { ...cells };
    let usedExternal = false;
    try {
      const text = await navigator.clipboard.readText();
      if (text && !copiedGrid) {
        const lines = text.split(/\r?\n/);
        lines.forEach((line, rOff) => {
          line.split('\t').forEach((val, cOff) => {
            const tr = selection.startRow + rOff;
            const tc = selection.startCol + cOff;
            if (tr < rowCount && tc < colCount) {
              nextCells[cellKey(tr, tc)] = { ...(nextCells[cellKey(tr, tc)] || {}), value: val };
            }
          });
        });
        usedExternal = true;
      }
    } catch {
      // use internal grid
    }
    if (!usedExternal && copiedGrid) {
      copiedGrid.forEach((rowArr, rOff) => {
        rowArr.forEach((cellData, cOff) => {
          const tr = selection.startRow + rOff;
          const tc = selection.startCol + cOff;
          if (tr < rowCount && tc < colCount) {
            nextCells[cellKey(tr, tc)] = { ...cellData };
          }
        });
      });
    }
    setCells(nextCells);
    scheduleSave({ cells: nextCells });
  };

  const handleCreateNewSheet = async () => {
    await flushSave();
    const id = await createSpreadsheet('Untitled Spreadsheet');
    onSelectId(id);
  };

  const handleDuplicate = async () => {
    if (!currentSheet) return;
    await flushSave();
    const copyId = await duplicateSpreadsheet({
      ...currentSheet,
      title: titleDraft || currentSheet.title,
      rowCount,
      colCount,
      cells,
      merges,
    });
    onSelectId(copyId);
  };

  const handleDeleteCurrent = async () => {
    if (!currentSheet) return;
    const remaining = activeSheets.filter((s) => s.id !== currentSheet.id);
    pendingRef.current = null;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    await trashSpreadsheet(currentSheet.id, true);
    onSelectId(remaining[0]?.id || null);
  };

  const filteredSheetList = useMemo(() => {
    const q = searchList.trim().toLowerCase();
    if (!q) return activeSheets;
    return activeSheets.filter((s) => s.title.toLowerCase().includes(q));
  }, [activeSheets, searchList]);

  const buildCurrentSnapshot = () =>
    currentSheet
      ? {
          ...currentSheet,
          title: titleDraft || currentSheet.title,
          rowCount,
          colCount,
          cells,
          merges,
        }
      : null;

  return (
    <div
      className="max-w-[1440px] mx-auto flex flex-col lg:flex-row gap-5 min-h-[calc(100vh-7.5rem)]"
      onMouseUp={() => setIsSelecting(false)}
    >
      {/* Sheets Sidebar */}
      <aside className="no-print w-full lg:w-64 shrink-0 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col max-h-[300px] lg:max-h-[calc(100vh-7.5rem)]">
        <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-2.5">
          <button
            type="button"
            onClick={handleCreateNewSheet}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            New Spreadsheet
          </button>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchList}
              onChange={(e) => setSearchList(e.target.value)}
              placeholder="Search spreadsheets..."
              aria-label="Search spreadsheets"
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
            />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredSheetList.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-8">
              No spreadsheets yet.
            </p>
          ) : (
            filteredSheetList.map((s) => {
              const isSelected = currentSheet?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={async () => {
                    await flushSave();
                    onSelectId(s.id);
                  }}
                  className={`w-full text-left px-3 py-2.5 rounded-lg transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium truncate">{s.title}</span>
                    {s.starred && <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    {formatRelativeTime(s.updatedAtMs)}
                  </p>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Spreadsheet Workspace */}
      <div className="flex-1 min-w-0 flex flex-col gap-3">
        {!currentSheet ? (
          <div className="flex-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl flex flex-col items-center justify-center p-10 text-center">
            <FileSpreadsheet className="w-10 h-10 text-slate-300 dark:text-slate-600 mb-3" />
            <h2 className="font-display text-lg font-semibold mb-1">Create your first spreadsheet</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mb-5">
              Organize budgets, plans, and tables with live formulas (SUM, AVERAGE, MIN, MAX), cell formatting, merges, sorting, filtering, and XLSX/CSV/PDF exports.
            </p>
            <button
              type="button"
              onClick={handleCreateNewSheet}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Create Blank Spreadsheet
            </button>
          </div>
        ) : (
          <>
            {/* Sheet Header + Toolbar */}
            <div className="no-print bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                  <input
                    type="text"
                    value={titleDraft}
                    onChange={(e) => {
                      setTitleDraft(e.target.value);
                      scheduleSave({ title: e.target.value });
                    }}
                    onBlur={() => void flushSave()}
                    aria-label="Spreadsheet title"
                    className="font-display text-base sm:text-lg font-semibold bg-transparent text-slate-900 dark:text-slate-100 border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[var(--accent-primary)] rounded-lg px-2 py-1 flex-1 min-w-0 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => updateSpreadsheetMeta(currentSheet.id, { starred: !currentSheet.starred })}
                    aria-label={currentSheet.starred ? 'Remove star' : 'Star spreadsheet'}
                    className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Star
                      className={`w-4 h-4 ${
                        currentSheet.starred ? 'text-amber-500 fill-amber-500' : 'text-slate-400'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleDuplicate}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    Duplicate
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const snap = buildCurrentSnapshot();
                      if (snap) exportSpreadsheetToXlsx(snap);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    XLSX
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const snap = buildCurrentSnapshot();
                      if (snap) exportSpreadsheetToCsv(snap);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    CSV
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const snap = buildCurrentSnapshot();
                      if (snap) exportSpreadsheetToPdf(snap);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    PDF
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrent}
                    aria-label="Move spreadsheet to trash"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Formatting & Structure Controls */}
              <div className="flex flex-wrap items-center gap-1 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ bold: !activeCellData.bold })}
                  aria-label="Toggle bold"
                  className={`p-1.5 rounded cursor-pointer ${
                    activeCellData.bold
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Bold className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ italic: !activeCellData.italic })}
                  aria-label="Toggle italic"
                  className={`p-1.5 rounded cursor-pointer ${
                    activeCellData.italic
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Italic className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ align: 'left' })}
                  aria-label="Align cell left"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <AlignLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ align: 'center' })}
                  aria-label="Align cell center"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <AlignCenter className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ align: 'right' })}
                  aria-label="Align cell right"
                  className="p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <AlignRight className="w-4 h-4" />
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                <label className="inline-flex items-center gap-1 p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Text color">
                  <Palette className="w-4 h-4" />
                  <input
                    type="color"
                    aria-label="Cell text color"
                    value={activeCellData.color || '#111827'}
                    onChange={(e) => applyStyleToSelection({ color: e.target.value })}
                    className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                  />
                </label>

                <label className="inline-flex items-center gap-1 p-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer" title="Cell background color">
                  <PaintBucket className="w-4 h-4" />
                  <input
                    type="color"
                    aria-label="Cell fill color"
                    value={activeCellData.bg || '#ffffff'}
                    onChange={(e) => applyStyleToSelection({ bg: e.target.value })}
                    className="w-4 h-4 p-0 border-0 bg-transparent cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => applyStyleToSelection({ border: !activeCellData.border })}
                  aria-label="Toggle strong cell border"
                  title="Toggle cell borders"
                  className={`p-1.5 rounded cursor-pointer ${
                    activeCellData.border
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Grid2x2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMerge}
                  title="Merge or unmerge selected cells"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Merge className="w-3.5 h-3.5" />
                  Merge
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => void handleCopyCells()}
                  title="Copy selected cells"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy
                </button>
                <button
                  type="button"
                  onClick={() => void handlePasteCells()}
                  title="Paste cells"
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Clipboard className="w-3.5 h-3.5" />
                  Paste
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Rows & Columns */}
                <button
                  type="button"
                  onClick={handleAddRow}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Rows3 className="w-3.5 h-3.5" />
                  +Row
                </button>
                <button
                  type="button"
                  onClick={handleDeleteRow}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Minus className="w-3 h-3" />
                  Row
                </button>
                <button
                  type="button"
                  onClick={handleAddCol}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Columns3 className="w-3.5 h-3.5" />
                  +Col
                </button>
                <button
                  type="button"
                  onClick={handleDeleteCol}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <Minus className="w-3 h-3" />
                  Col
                </button>

                <span className="w-px h-5 bg-slate-200 dark:bg-slate-700 mx-1" aria-hidden="true" />

                {/* Sort & Filter */}
                <button
                  type="button"
                  onClick={() => handleSort('asc')}
                  title={`Sort column ${colIndexToLetter(selection.startCol)} A→Z`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <ArrowUpAZ className="w-3.5 h-3.5" />
                  Sort
                </button>
                <button
                  type="button"
                  onClick={() => handleSort('desc')}
                  title={`Sort column ${colIndexToLetter(selection.startCol)} Z→A`}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-xs hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
                >
                  <ArrowDownAZ className="w-3.5 h-3.5" />
                  Desc
                </button>

                <div className="flex items-center gap-1.5 ml-auto">
                  <Filter className="w-3.5 h-3.5 text-slate-400" />
                  <select
                    aria-label="Filter column"
                    value={filterCol === null ? 'all' : String(filterCol)}
                    onChange={(e) => setFilterCol(e.target.value === 'all' ? null : Number(e.target.value))}
                    className="text-xs px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                  >
                    <option value="all">All cols</option>
                    {Array.from({ length: colCount }, (_, c) => (
                      <option key={c} value={c}>
                        Col {colIndexToLetter(c)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="search"
                    value={filterQuery}
                    onChange={(e) => setFilterQuery(e.target.value)}
                    placeholder="Filter rows..."
                    aria-label="Filter spreadsheet rows"
                    className="w-28 sm:w-36 px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
                  />
                </div>
              </div>

              {/* Formula Bar */}
              <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-xs font-mono-tabular font-medium text-slate-700 dark:text-slate-200 min-w-[54px] text-center">
                  {colIndexToLetter(selection.startCol)}
                  {selection.startRow + 1}
                </div>
                <span className="text-xs font-mono text-slate-400 italic px-1">fx</span>
                <input
                  type="text"
                  aria-label="Formula bar"
                  value={editingKey === activeCellKey ? editBuffer : activeCellData.value}
                  onFocus={() => {
                    setEditingKey(activeCellKey);
                    setEditBuffer(activeCellData.value);
                  }}
                  onChange={(e) => {
                    setEditBuffer(e.target.value);
                    commitCellValue(selection.startRow, selection.startCol, e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setEditingKey(null);
                      setSelection((s) => ({
                        startRow: Math.min(rowCount - 1, s.startRow + 1),
                        endRow: Math.min(rowCount - 1, s.startRow + 1),
                        startCol: s.startCol,
                        endCol: s.startCol,
                      }));
                    }
                  }}
                  placeholder="Enter value or formula (e.g. =SUM(A1:A5), =AVERAGE(B1:B5), =MIN(C1:C5), =MAX(C1:C5))"
                  className="flex-1 px-3 py-1 text-xs font-mono-tabular rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 focus:outline-none focus:border-[var(--accent-primary)]"
                />
              </div>
            </div>

            {/* Interactive Spreadsheet Grid */}
            <div
              tabIndex={0}
              aria-label="Spreadsheet grid"
              onKeyDown={(e) => {
                if (editingKey) return;
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'c') {
                  e.preventDefault();
                  void handleCopyCells();
                  return;
                }
                if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'v') {
                  e.preventDefault();
                  void handlePasteCells();
                  return;
                }
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const nr = Math.min(rowCount - 1, selection.startRow + 1);
                  setSelection({ startRow: nr, startCol: selection.startCol, endRow: nr, endCol: selection.startCol });
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  const nr = Math.max(0, selection.startRow - 1);
                  setSelection({ startRow: nr, startCol: selection.startCol, endRow: nr, endCol: selection.startCol });
                } else if (e.key === 'ArrowRight') {
                  e.preventDefault();
                  const nc = Math.min(colCount - 1, selection.startCol + 1);
                  setSelection({ startRow: selection.startRow, startCol: nc, endRow: selection.startRow, endCol: nc });
                } else if (e.key === 'ArrowLeft') {
                  e.preventDefault();
                  const nc = Math.max(0, selection.startCol - 1);
                  setSelection({ startRow: selection.startRow, startCol: nc, endRow: selection.startRow, endCol: nc });
                } else if (e.key === 'Enter' || e.key === 'F2') {
                  e.preventDefault();
                  setEditingKey(activeCellKey);
                  setEditBuffer(activeCellData.value);
                } else if (e.key === 'Delete' || e.key === 'Backspace') {
                  e.preventDefault();
                  const nextCells = { ...cells };
                  for (let r = normSelection.minR; r <= normSelection.maxR; r++) {
                    for (let c = normSelection.minC; c <= normSelection.maxC; c++) {
                      const k = cellKey(r, c);
                      if (nextCells[k]) {
                        nextCells[k] = { ...nextCells[k], value: '' };
                      }
                    }
                  }
                  setCells(nextCells);
                  scheduleSave({ cells: nextCells });
                }
              }}
              className="flex-1 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl overflow-auto max-h-[calc(100vh-19.5rem)] focus:outline-none"
            >
              <table className="border-collapse table-fixed select-none text-xs">
                <thead className="sticky top-0 z-20 bg-slate-50 dark:bg-slate-900">
                  <tr>
                    <th className="w-11 border-b border-r border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 text-slate-400 font-normal" />
                    {Array.from({ length: colCount }, (_, c) => (
                      <th
                        key={c}
                        className={`w-28 min-w-[104px] h-8 border-b border-r border-slate-200 dark:border-slate-800 font-medium text-center font-mono-tabular ${
                          c >= normSelection.minC && c <= normSelection.maxC
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {colIndexToLetter(c)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map((r) => (
                    <tr key={r} className="h-9">
                      <th
                        className={`sticky left-0 z-10 border-b border-r border-slate-200 dark:border-slate-800 font-mono-tabular font-normal text-center ${
                          r >= normSelection.minR && r <= normSelection.maxR
                            ? 'bg-[var(--accent-soft)] text-[var(--accent-strong)]'
                            : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {r + 1}
                      </th>
                      {Array.from({ length: colCount }, (_, c) => {
                        const mergeInfo = findMergeForCell(r, c, merges);
                        if (mergeInfo && !mergeInfo.isOrigin) return null;

                        const k = cellKey(r, c);
                        const data = cells[k] || { value: '' };
                        const displayVal = evaluateCellValue(k, cells);
                        const isSelected =
                          r >= normSelection.minR &&
                          r <= normSelection.maxR &&
                          c >= normSelection.minC &&
                          c <= normSelection.maxC;
                        const isActive = r === selection.startRow && c === selection.startCol;
                        const isEditing = editingKey === k;
                        const rowSpan = mergeInfo ? mergeInfo.merge.endRow - mergeInfo.merge.startRow + 1 : 1;
                        const colSpan = mergeInfo ? mergeInfo.merge.endCol - mergeInfo.merge.startCol + 1 : 1;
                        const isNumeric = displayVal !== '' && !Number.isNaN(Number(displayVal));

                        return (
                          <td
                            key={k}
                            rowSpan={rowSpan}
                            colSpan={colSpan}
                            onMouseDown={(e) => {
                              if (e.shiftKey) {
                                setSelection((s) => ({ ...s, endRow: r, endCol: c }));
                              } else {
                                setSelection({ startRow: r, startCol: c, endRow: r, endCol: c });
                                setIsSelecting(true);
                              }
                              if (editingKey && editingKey !== k) {
                                setEditingKey(null);
                              }
                            }}
                            onMouseEnter={() => {
                              if (isSelecting) {
                                setSelection((s) => ({ ...s, endRow: r, endCol: c }));
                              }
                            }}
                            onDoubleClick={() => {
                              setEditingKey(k);
                              setEditBuffer(data.value);
                            }}
                            style={{
                              backgroundColor: data.bg || undefined,
                              color: data.color || undefined,
                              textAlign: data.align || (isNumeric ? 'right' : 'left'),
                            }}
                            className={`px-2 py-1 align-middle truncate relative ${
                              data.border
                                ? 'border-2 border-slate-700 dark:border-slate-300'
                                : 'border-b border-r border-slate-200 dark:border-slate-800'
                            } ${data.bold ? 'font-semibold' : ''} ${data.italic ? 'italic' : ''} ${
                              isNumeric ? 'font-mono-tabular' : ''
                            } ${
                              isActive
                                ? 'ring-2 ring-inset ring-[var(--accent-primary)] z-10'
                                : isSelected
                                ? 'bg-[var(--accent-soft)]/60'
                                : ''
                            }`}
                          >
                            {isEditing ? (
                              <input
                                autoFocus
                                type="text"
                                value={editBuffer}
                                onChange={(e) => setEditBuffer(e.target.value)}
                                onBlur={() => {
                                  commitCellValue(r, c, editBuffer);
                                  setEditingKey(null);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    commitCellValue(r, c, editBuffer);
                                    setEditingKey(null);
                                    const nextR = Math.min(rowCount - 1, r + 1);
                                    setSelection({ startRow: nextR, startCol: c, endRow: nextR, endCol: c });
                                  } else if (e.key === 'Tab') {
                                    e.preventDefault();
                                    commitCellValue(r, c, editBuffer);
                                    setEditingKey(null);
                                    const nextC = Math.min(colCount - 1, c + 1);
                                    setSelection({ startRow: r, startCol: nextC, endRow: r, endCol: nextC });
                                  } else if (e.key === 'Escape') {
                                    setEditingKey(null);
                                  }
                                }}
                                className="w-full h-full bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 outline-none text-xs"
                              />
                            ) : (
                              <span className="block truncate">{displayVal}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="no-print flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1 tabular-nums">
              <span>
                {rowCount} rows × {colCount} columns · Double-click any cell or use the fx bar to enter formulas
              </span>
              <span>Last saved: {formatRelativeTime(currentSheet.updatedAtMs)}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
