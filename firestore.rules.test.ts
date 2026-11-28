import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));

test('firestore.rules starts with rules_version 2 and default-deny safety net', () => {
  assert.match(rulesContent, /rules_version\s*=\s*'2';/);
  assert.match(rulesContent, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('every collection in firebase-blueprint.json has a corresponding match block in firestore.rules', () => {
  const paths = Object.keys(blueprint.firestore);
  const expectedSegments = [
    'match /users/{userId}',
    'match /folders/{folderId}',
    'match /documents/{documentId}',
    'match /spreadsheets/{spreadsheetId}',
    'match /projects/{projectId}',
    'match /tasks/{taskId}',
    'match /events/{eventId}',
    'match /notes/{noteId}',
    'match /checklists/{checklistId}',
  ];
  assert.equal(paths.length, expectedSegments.length);
  for (const segment of expectedSegments) {
    assert.ok(rulesContent.includes(segment), `Missing security rule block for ${segment}`);
  }
});

test('Dirty Dozen guards: email_verified, PII isolation, ID regex, server timestamps, and hasOnly are enforced', () => {
  assert.match(rulesContent, /request\.auth\.token\.email_verified == true/);
  assert.match(rulesContent, /match \/users\/\{userId\}[\s\S]*?allow list: if false;/);
  assert.match(rulesContent, /id\.matches\('\^\[a-zA-Z0-9_\\\\-\]\+\$'\)/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rulesContent, /incoming\(\)\.ownerId == existing\(\)\.ownerId/);
  assert.match(rulesContent, /incoming\(\)\.createdAt == existing\(\)\.createdAt/);
  assert.match(rulesContent, /affectedKeys\(\)\.hasOnly/);
});

test('Dirty Dozen guard: no blanket signed-in list reads or get() inside allow list', () => {
  assert.doesNotMatch(rulesContent, /allow list:\s*if\s*isSignedIn\(\)\s*;/);
  const listLines = rulesContent.split('\n').filter((line) => line.includes('allow list:'));
  assert.ok(listLines.length >= 9);
  for (const line of listLines) {
    assert.doesNotMatch(line, /\bget\(|\bexists\(/, `Cost-attack risk in list rule: ${line}`);
  }
});
