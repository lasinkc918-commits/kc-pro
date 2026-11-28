import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateChecklistProgress,
  countHtmlWords,
  filterAndSortTasks,
  generateSafeId,
  parseWorkspaceBackup,
  reorderList,
} from './workspaceLogic';
import { TaskItem } from '../types/workspace';

test('generateSafeId strictly matches Firestore isValidId regex', () => {
  for (let i = 0; i < 20; i++) {
    const id = generateSafeId('doc');
    assert.match(id, /^[a-zA-Z0-9_-]+$/);
    assert.ok(id.length >= 1 && id.length <= 128);
  }
});

test('calculateChecklistProgress computes accurate percentages and handles empty lists', () => {
  assert.deepEqual(calculateChecklistProgress([]), { completed: 0, total: 0, percentage: 0 });
  const res = calculateChecklistProgress([
    { id: '1', text: 'A', done: true },
    { id: '2', text: 'B', done: false },
    { id: '3', text: 'C', done: true },
  ]);
  assert.deepEqual(res, { completed: 2, total: 3, percentage: 67 });
});

test('reorderList moves items without mutating original array', () => {
  const original = ['a', 'b', 'c', 'd'];
  const moved = reorderList(original, 0, 2);
  assert.deepEqual(moved, ['b', 'c', 'a', 'd']);
  assert.deepEqual(original, ['a', 'b', 'c', 'd']);
});

test('filterAndSortTasks sorts incomplete high-priority tasks first and respects filters', () => {
  const tasks: TaskItem[] = [
    {
      id: 't1',
      ownerId: 'u1',
      title: 'Low task',
      description: '',
      completed: false,
      dueDate: '2026-11-28',
      priority: 'low',
      category: 'Personal',
      reminder: '',
      projectId: 'p1',
      trashed: false,
      trashedAt: 0,
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 't2',
      ownerId: 'u1',
      title: 'Urgent report',
      description: 'Finish slides',
      completed: false,
      dueDate: '2026-11-27',
      priority: 'high',
      category: 'Work',
      reminder: '',
      projectId: 'p1',
      trashed: false,
      trashedAt: 0,
      createdAtMs: 1,
      updatedAtMs: 2,
    },
    {
      id: 't3',
      ownerId: 'u1',
      title: 'Done high task',
      description: '',
      completed: true,
      dueDate: '2026-11-27',
      priority: 'high',
      category: 'Work',
      reminder: '',
      projectId: 'p1',
      trashed: false,
      trashedAt: 0,
      createdAtMs: 1,
      updatedAtMs: 3,
    },
  ];

  const all = filterAndSortTasks(tasks, {
    query: '',
    status: 'all',
    priority: 'all',
    projectId: 'all',
    category: 'all',
    todayISO: '2026-11-27',
  });
  assert.deepEqual(
    all.map((t) => t.id),
    ['t2', 't1', 't3']
  );

  const todayOnly = filterAndSortTasks(tasks, {
    query: 'report',
    status: 'today',
    priority: 'high',
    projectId: 'p1',
    category: 'Work',
    todayISO: '2026-11-27',
  });
  assert.deepEqual(
    todayOnly.map((t) => t.id),
    ['t2']
  );
});

test('countHtmlWords strips markup accurately', () => {
  const stats = countHtmlWords('<h1>Quarterly Plan</h1><p>Write <strong>clear</strong> notes.</p>');
  assert.equal(stats.words, 5);
});

test('parseWorkspaceBackup validates schema and rejects malformed payloads', () => {
  assert.throws(() => parseWorkspaceBackup('{not json'), /Invalid JSON/);
  assert.throws(() => parseWorkspaceBackup(JSON.stringify({ version: 1 })), /missing a valid/);

  const valid = parseWorkspaceBackup(
    JSON.stringify({
      version: 1,
      exportedAt: '2026-11-27T00:00:00Z',
      folders: [],
      documents: [],
      spreadsheets: [],
      projects: [],
      tasks: [],
      events: [],
      notes: [],
      checklists: [],
    })
  );
  assert.equal(valid.version, 1);
});
