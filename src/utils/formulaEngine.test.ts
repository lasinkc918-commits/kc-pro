import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cellKey,
  colIndexToLetter,
  evaluateCellValue,
  expandRange,
  findMergeForCell,
  getVisibleRowIndices,
  letterToColIndex,
  sortSheetByColumn,
} from './formulaEngine';
import { CellData } from '../types/workspace';

test('column letter conversion round-trips accurately including multi-letter columns', () => {
  assert.equal(colIndexToLetter(0), 'A');
  assert.equal(colIndexToLetter(25), 'Z');
  assert.equal(colIndexToLetter(26), 'AA');
  assert.equal(letterToColIndex('A'), 0);
  assert.equal(letterToColIndex('Z'), 25);
  assert.equal(letterToColIndex('AA'), 26);
});

test('formula engine evaluates SUM, AVERAGE, MIN, MAX, COUNT, and arithmetic expressions', () => {
  const cells: Record<string, CellData> = {
    [cellKey(0, 0)]: { value: '10' },
    [cellKey(1, 0)]: { value: '20' },
    [cellKey(2, 0)]: { value: '30' },
    [cellKey(3, 0)]: { value: '40' },
    [cellKey(0, 1)]: { value: '=SUM(A1:A4)' },
    [cellKey(1, 1)]: { value: '=AVERAGE(A1:A4)' },
    [cellKey(2, 1)]: { value: '=MIN(A1:A4)' },
    [cellKey(3, 1)]: { value: '=MAX(A1:A4)' },
    [cellKey(4, 1)]: { value: '=COUNT(A1:A4)' },
    [cellKey(5, 1)]: { value: '=(A1 + A2) * 2 - A3 / 3' },
  };

  assert.equal(evaluateCellValue(cellKey(0, 1), cells), '100');
  assert.equal(evaluateCellValue(cellKey(1, 1), cells), '25');
  assert.equal(evaluateCellValue(cellKey(2, 1), cells), '10');
  assert.equal(evaluateCellValue(cellKey(3, 1), cells), '40');
  assert.equal(evaluateCellValue(cellKey(4, 1), cells), '4');
  assert.equal(evaluateCellValue(cellKey(5, 1), cells), '50');
});

test('formula engine detects circular references and division by zero safely', () => {
  const cells: Record<string, CellData> = {
    [cellKey(0, 0)]: { value: '=B1' },
    [cellKey(0, 1)]: { value: '=A1' },
    [cellKey(1, 0)]: { value: '=10/0' },
  };
  assert.equal(evaluateCellValue(cellKey(0, 0), cells), '#CYCLE!');
  assert.equal(evaluateCellValue(cellKey(1, 0), cells), '#DIV/0!');
});

test('sortSheetByColumn preserves header row and sorts numerically and alphabetically', () => {
  const cells: Record<string, CellData> = {
    [cellKey(0, 0)]: { value: 'Item' },
    [cellKey(0, 1)]: { value: 'Cost' },
    [cellKey(1, 0)]: { value: 'Notebook' },
    [cellKey(1, 1)]: { value: '15' },
    [cellKey(2, 0)]: { value: 'Desk' },
    [cellKey(2, 1)]: { value: '250' },
    [cellKey(3, 0)]: { value: 'Pen' },
    [cellKey(3, 1)]: { value: '5' },
  };

  const asc = sortSheetByColumn(cells, 5, 2, 1, 'asc', true);
  assert.equal(asc[cellKey(0, 0)].value, 'Item');
  assert.equal(asc[cellKey(1, 0)].value, 'Pen');
  assert.equal(asc[cellKey(2, 0)].value, 'Notebook');
  assert.equal(asc[cellKey(3, 0)].value, 'Desk');

  const desc = sortSheetByColumn(cells, 5, 2, 1, 'desc', true);
  assert.equal(desc[cellKey(1, 0)].value, 'Desk');
  assert.equal(desc[cellKey(3, 0)].value, 'Pen');
});

test('expandRange, findMergeForCell, and getVisibleRowIndices behave accurately', () => {
  assert.deepEqual(expandRange('A1', 'B2'), ['0_0', '0_1', '1_0', '1_1']);

  const merges = [{ startRow: 0, startCol: 0, endRow: 1, endCol: 2 }];
  assert.equal(findMergeForCell(0, 0, merges)?.isOrigin, true);
  assert.equal(findMergeForCell(1, 1, merges)?.isOrigin, false);
  assert.equal(findMergeForCell(2, 0, merges), null);

  const cells: Record<string, CellData> = {
    [cellKey(0, 0)]: { value: 'Name' },
    [cellKey(1, 0)]: { value: 'Alpha' },
    [cellKey(2, 0)]: { value: 'Beta' },
  };
  assert.deepEqual(getVisibleRowIndices(cells, 3, 1, 0, 'bet'), [0, 2]);
});
