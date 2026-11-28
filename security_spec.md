# DAYFLOW Security Specification (Phase 0: Payload-First Security TDD)

## 1. Data Invariants
1. **Strict Single-Tenant Isolation**: Every document under `/users/{userId}` and all subcollections (`folders`, `documents`, `spreadsheets`, `projects`, `tasks`, `events`, `notes`, `checklists`) belongs exclusively to `userId == request.auth.uid` AND `resource.data.ownerId == request.auth.uid`. No user may read, list, create, update, or delete another user's workspace data.
2. **Verified Google Authentication Only**: All reads and writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Master Gate**: Creating any subcollection item under `/users/{userId}/...` requires the parent `/users/{userId}` document to exist.
4. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be mutated after creation (`incoming().ownerId == existing().ownerId && incoming().createdAt == existing().createdAt`).
5. **Server Timestamp Integrity**: `createdAt == request.time` on create; `updatedAt == request.time` on create and update.
6. **Strict Schema & Volumetric Caps**: Every string field has explicit `.size()` bounds; every array has explicit `.size()` bounds and element type verification; every document ID matches `^[a-zA-Z0-9_\-]+$` with length `<= 128`; shadow fields are rejected via `hasOnly()`.
7. **PII Isolation**: User email and profile fields live exclusively on `/users/{userId}`, readable only by the authenticated owner (`allow list: if false`).

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B attempts `get(/users/userA/documents/doc1)` -> DENIED.
2. **Cross-Tenant List**: User B attempts `list(/users/userA/tasks)` -> DENIED.
3. **Unverified Email Write**: Authenticated token with `email_verified: false` attempts to create `/users/userA/notes/note1` -> DENIED.
4. **Owner Spoofing on Create**: User A attempts to create `/users/userA/documents/doc1` with `ownerId: "userB"` -> DENIED.
5. **Owner Mutation on Update**: User A attempts to update `/users/userA/tasks/task1` changing `ownerId` -> DENIED.
6. **Shadow Field Injection (Ghost Field)**: User A sends `{ ..., isAdmin: true }` on create or update -> DENIED via `hasOnly()`.
7. **Client Timestamp Forgery**: User A creates a note with `createdAt: Timestamp.fromDate(new Date('2020-01-01'))` instead of `request.time` -> DENIED.
8. **Immutable `createdAt` Tampering**: User A updates a spreadsheet and changes `createdAt` -> DENIED.
9. **Path ID Poisoning**: User A attempts to create `/users/userA/documents/invalid$id!with..spaces` or a 200-char ID -> DENIED via `isValidId()`.
10. **Volumetric String Exhaustion**: User A attempts to create a task with a 5000-character `title` (limit 200) -> DENIED.
11. **Array Type / Bound Poisoning**: User A creates a checklist with `items: [12345]` (non-map) or 501 items -> DENIED.
12. **User Directory Scraping (PII Leak)**: User A attempts `list(/users)` -> DENIED (`allow list: if false`).
