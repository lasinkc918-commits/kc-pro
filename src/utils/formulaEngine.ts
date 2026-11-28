import { CellData, CellMerge } from '../types/workspace';

export function colIndexToLetter(index: number): string {
  let result = '';
  let n = index;
  while (n >= 0) {
    result = String.fromCharCode((n % 26) + 65) + result;
    n = Math.floor(n / 26) - 1;
  }
  return result;
}

export function letterToColIndex(letters: string): number {
  const upper = letters.toUpperCase();
  let result = 0;
  for (let i = 0; i < upper.length; i++) {
    result = result * 26 + (upper.charCodeAt(i) - 64);
  }
  return result - 1;
}

export function cellKey(row: number, col: number): string {
  return `${row}_${col}`;
}

export function parseCellRef(ref: string): { row: number; col: number } | null {
  const match = ref.trim().toUpperCase().match(/^([A-Z]+)(\d+)$/);
  if (!match) return null;
  const col = letterToColIndex(match[1]);
  const row = parseInt(match[2], 10) - 1;
  if (row < 0 || col < 0) return null;
  return { row, col };
}

export function expandRange(startRef: string, endRef: string): string[] {
  const start = parseCellRef(startRef);
  const end = parseCellRef(endRef);
  if (!start || !end) return [];
  const minR = Math.min(start.row, end.row);
  const maxR = Math.max(start.row, end.row);
  const minC = Math.min(start.col, end.col);
  const maxC = Math.max(start.col, end.col);
  const keys: string[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      keys.push(cellKey(r, c));
    }
  }
  return keys;
}

function splitTopLevelArgs(expr: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let current = '';
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      args.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim().length > 0) args.push(current.trim());
  return args;
}

// Safe recursive-descent arithmetic parser for formula expressions (no eval / Function)
function evaluateArithmetic(expr: string): number {
  let pos = 0;
  const s = expr.replace(/\s+/g, '');

  function parseExpression(): number {
    let val = parseTerm();
    while (pos < s.length && (s[pos] === '+' || s[pos] === '-')) {
      const op = s[pos++];
      const right = parseTerm();
      val = op === '+' ? val + right : val - right;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parseFactor();
    while (pos < s.length && (s[pos] === '*' || s[pos] === '/')) {
      const op = s[pos++];
      const right = parseFactor();
      if (op === '/') {
        if (right === 0) throw new Error('#DIV/0!');
        val = val / right;
      } else {
        val = val * right;
      }
    }
    return val;
  }

  function parseFactor(): number {
    if (s[pos] === '+') {
      pos++;
      return parseFactor();
    }
    if (s[pos] === '-') {
      pos++;
      return -parseFactor();
    }
    if (s[pos] === '(') {
      pos++;
      const val = parseExpression();
      if (s[pos] !== ')') throw new Error('#ERROR!');
      pos++;
      return val;
    }
    const start = pos;
    while (pos < s.length && ((s[pos] >= '0' && s[pos] <= '9') || s[pos] === '.')) {
      pos++;
    }
    if (start === pos) throw new Error('#ERROR!');
    const num = Number(s.slice(start, pos));
    if (Number.isNaN(num)) throw new Error('#VALUE!');
    return num;
  }

  const result = parseExpression();
  if (pos !== s.length) throw new Error('#ERROR!');
  return result;
}

export function evaluateCellValue(
  key: string,
  cells: Record<string, CellData>,
  visited: Set<string> = new Set()
): string {
  const raw = cells[key]?.value ?? '';
  if (!raw.startsWith('=')) return raw;
  if (visited.has(key)) return '#CYCLE!';

  const nextVisited = new Set(visited);
  nextVisited.add(key);

  const formula = raw.slice(1).trim();
  if (!formula) return '';

  const getNumericVal = (targetKey: string): number | null => {
    const valStr = evaluateCellValue(targetKey, cells, nextVisited);
    if (valStr.startsWith('#')) throw new Error(valStr);
    if (valStr.trim() === '') return null;
    const n = Number(valStr);
    return Number.isFinite(n) ? n : null;
  };

  try {
    // Evaluate built-in functions: SUM, AVERAGE, AVG, MIN, MAX, COUNT
    const resolveFunctions = (input: string): string => {
      const fnRegex = /\b(SUM|AVERAGE|AVG|MIN|MAX|COUNT)\(([^()]*)\)/gi;
      let current = input;
      let guard = 0;
      while (fnRegex.test(current) && guard < 20) {
        guard++;
        current = current.replace(fnRegex, (_match, fnName: string, argStr: string) => {
          const args = splitTopLevelArgs(argStr);
          const numbers: number[] = [];
          for (const arg of args) {
            if (arg.includes(':')) {
              const [a, b] = arg.split(':');
              const rangeKeys = expandRange(a, b);
              for (const rk of rangeKeys) {
                const n = getNumericVal(rk);
                if (n !== null) numbers.push(n);
              }
            } else if (/^[A-Za-z]+\d+$/.test(arg)) {
              const ref = parseCellRef(arg);
              if (ref) {
                const n = getNumericVal(cellKey(ref.row, ref.col));
                if (n !== null) numbers.push(n);
              }
            } else {
              const subVal = evaluateArithmetic(arg);
              if (Number.isFinite(subVal)) numbers.push(subVal);
            }
          }

          const upperFn = fnName.toUpperCase();
          if (upperFn === 'COUNT') return String(numbers.length);
          if (numbers.length === 0) return '0';
          if (upperFn === 'SUM') {
            return String(numbers.reduce((acc, v) => acc + v, 0));
          }
          if (upperFn === 'AVERAGE' || upperFn === 'AVG') {
            return String(numbers.reduce((acc, v) => acc + v, 0) / numbers.length);
          }
          if (upperFn === 'MIN') {
            return String(Math.min(...numbers));
          }
          if (upperFn === 'MAX') {
            return String(Math.max(...numbers));
          }
          return '0';
        });
      }
      return current;
    };

    let resolved = resolveFunctions(formula);

    // Replace remaining individual cell references (e.g. A1 + B2)
    resolved = resolved.replace(/\b([A-Za-z]+\d+)\b/g, (match) => {
      const ref = parseCellRef(match);
      if (!ref) return '0';
      const n = getNumericVal(cellKey(ref.row, ref.col));
      return String(n ?? 0);
    });

    const numResult = evaluateArithmetic(resolved);
    if (!Number.isFinite(numResult)) return '#NUM!';
    return Number.isInteger(numResult) ? String(numResult) : String(Number(numResult.toFixed(6)));
  } catch (err) {
    if (err instanceof Error && err.message.startsWith('#')) {
      return err.message;
    }
    return '#ERROR!';
  }
}

export function sortSheetByColumn(
  cells: Record<string, CellData>,
  rowCount: number,
  colCount: number,
  sortCol: number,
  direction: 'asc' | 'desc',
  keepHeaderRow: boolean
): Record<string, CellData> {
  const startRow = keepHeaderRow ? 1 : 0;
  const rows: { originalRow: number; sortVal: string; rowCells: Record<number, CellData> }[] = [];

  for (let r = startRow; r < rowCount; r++) {
    const rowCells: Record<number, CellData> = {};
    let hasContent = false;
    for (let c = 0; c < colCount; c++) {
      const data = cells[cellKey(r, c)];
      if (data) {
        rowCells[c] = data;
        if (data.value.trim() !== '') hasContent = true;
      }
    }
    if (hasContent) {
      const sortVal = evaluateCellValue(cellKey(r, sortCol), cells);
      rows.push({ originalRow: r, sortVal, rowCells });
    }
  }

  rows.sort((a, b) => {
    const aNum = Number(a.sortVal);
    const bNum = Number(b.sortVal);
    const bothNumeric = a.sortVal.trim() !== '' && b.sortVal.trim() !== '' && !Number.isNaN(aNum) && !Number.isNaN(bNum);
    const cmp = bothNumeric
      ? aNum - bNum
      : a.sortVal.localeCompare(b.sortVal, undefined, { numeric: true, sensitivity: 'base' });
    return direction === 'asc' ? cmp : -cmp;
  });

  const nextCells: Record<string, CellData> = {};
  if (keepHeaderRow) {
    for (let c = 0; c < colCount; c++) {
      const headerCell = cells[cellKey(0, c)];
      if (headerCell) nextCells[cellKey(0, c)] = headerCell;
    }
  }

  rows.forEach((entry, idx) => {
    const targetRow = startRow + idx;
    for (const [colStr, data] of Object.entries(entry.rowCells)) {
      nextCells[cellKey(targetRow, Number(colStr))] = data;
    }
  });

  return nextCells;
}

export function findMergeForCell(
  row: number,
  col: number,
  merges: CellMerge[]
): { merge: CellMerge; isOrigin: boolean } | null {
  for (const m of merges) {
    if (row >= m.startRow && row <= m.endRow && col >= m.startCol && col <= m.endCol) {
      return { merge: m, isOrigin: row === m.startRow && col === m.startCol };
    }
  }
  return null;
}

export function getVisibleRowIndices(
  cells: Record<string, CellData>,
  rowCount: number,
  colCount: number,
  filterCol: number | null,
  filterQuery: string
): number[] {
  const q = filterQuery.trim().toLowerCase();
  const indices: number[] = [];
  for (let r = 0; r < rowCount; r++) {
    if (!q) {
      indices.push(r);
      continue;
    }
    if (r === 0) {
      indices.push(r);
      continue;
    }
    if (filterCol !== null) {
      const val = evaluateCellValue(cellKey(r, filterCol), cells).toLowerCase();
      if (val.includes(q)) indices.push(r);
    } else {
      let matched = false;
      for (let c = 0; c < colCount; c++) {
        if (evaluateCellValue(cellKey(r, c), cells).toLowerCase().includes(q)) {
          matched = true;
          break;
        }
      }
      if (matched) indices.push(r);
    }
  }
  return indices;
}
