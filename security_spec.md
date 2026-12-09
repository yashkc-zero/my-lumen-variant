# Lumen Daily Planner — Firestore Security Specification

## 1. Data Invariants
1. **Strict Single-Owner Isolation**: Every workspace document (`/users/{userId}`) and every subcollection document (`tasks`, `habits`, `templates`, `transactions`, `recurringRules`, `dreams`, `focusHistory`, `weeklyReviews`) is strictly private to `request.auth.uid == userId` with `request.auth.token.email_verified == true`.
2. **Master Gate Parent Existence**: Subcollection writes require the parent `/users/{userId}` workspace document to exist (`exists(/databases/$(database)/documents/users/$(userId))`) and belong to `request.auth.uid`.
3. **Immutable Ownership & Creation Timestamps**: `ownerId` and `createdAt` can never be modified after document creation; `createdAt == request.time` on create and `updatedAt == request.time` on create/update.
4. **Strict Schema & Bounded Sizes**: All strings have explicit `.size()` caps matching `firebase-blueprint.json`; all arrays (`completedDates`, `freezeDates`, `blocks`, `customTaskCategories`) are strictly bounded; shadow/unknown fields are rejected via `hasOnly()`.
5. **Path ID Hardening**: Single-document `get`, `create`, `update`, and `delete` enforce `isValidId()` (`^[a-zA-Z0-9_\-]+$`, `<= 128` chars).

## 2. The "Dirty Dozen" Adversarial Payloads (All MUST fail with `PERMISSION_DENIED`)
1. **Cross-User Read**: User B attempts `get` on `/users/userA/tasks/task-1`.
2. **Cross-User Write**: User B attempts `create` on `/users/userA/dreams/dream-1` with `ownerId: "userB"`.
3. **Unverified Email Bypass**: Authenticated user with `email_verified: false` attempts to write `/users/{uid}`.
4. **Shadow Field Injection**: Owner sends `{ ...validTask, isAdmin: true }` on create.
5. **Owner Spoofing on Create**: Owner writes `/users/userA/tasks/task-1` with `ownerId: "userB"`.
6. **Immutable `createdAt` Tampering**: Owner updates a task and mutates `createdAt` to an arbitrary client date.
7. **Client Timestamp Forgery**: Owner creates a task with `createdAt: Timestamp(2020-01-01)` instead of `serverTimestamp()`.
8. **ID Poisoning**: Owner attempts `create` at `/users/userA/tasks/invalid$id!with..chars`.
9. **Resource Exhaustion (Oversized String)**: Owner writes a dream with a 2,000-character `title` (> `maxLength: 160`).
10. **Unbounded Array Injection**: Owner writes a habit with 500 entries in `completedDates` (> 366 limit).
11. **Invalid Enum Injection**: Owner writes a transaction with `type: "crypto_scam"` (not in `['income','spend','investment','savings']`).
12. **Value Poisoning on Allowed Update Field**: Owner updates a dream's `done` field to string `"yes"` instead of boolean.
