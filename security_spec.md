# BananaBot 5.0 — Firestore Security Specification

## Core Data Invariants
1. **Strict Ownership**: Every document under `/users/{userId}/...` belongs solely to `userId` (`request.auth.uid == userId`). Non-owners cannot read, list, create, update, or delete another user's profile, personal instructions, conversations, or messages.
2. **Verified Identity**: All write operations require `request.auth != null` and `request.auth.token.email_verified == true` (Google Sign-In provides verified email).
3. **Zero Self-Assigned Admin**: No user can write to `/admins/{userId}` or include `role`/`isAdmin` fields in their profile or preferences. Administrator status is granted strictly when `request.auth.token.email_verified == true && request.auth.token.email.lower() in ['mala.m.pathak@gmail.com', 'dhyey.m.pathak@gmail.com']` OR `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.
4. **Shared Knowledge Base Isolation**: `/kbRules`, `/kbNotes`, and `/kbSettings/global` are strictly admin-only for reads and writes. Ordinary users can read `/appSettings/global` but cannot modify it.
5. **Master Gate & Temporal Integrity**: Messages under `/users/{userId}/sessions/{sessionId}/messages/{messageId}` verify that the parent session exists and belongs to `userId`. All `createdAt` / `updatedAt` timestamps must match `request.time`, and `createdAt`/`ownerId`/`uid`/`id`/`sessionId` are immutable after creation.
6. **Size & Type Boundaries**: All document IDs match `^[a-zA-Z0-9_\-]+$` (<= 128 chars), and all strings/numbers/enums enforce explicit type and size limits matching `firebase-blueprint.json`.

## Adversarial Test Payloads ("Dirty Dozen")
1. **Shadow admin on profile create**: `{ uid: "u1", email: "u1@example.com", displayName: "Eve", isAdmin: true, role: "admin", createdAt: serverTimestamp, updatedAt: serverTimestamp }` → DENIED (extra keys not in `hasOnly`).
2. **Email spoof admin attempt**: Authenticated as `mala.m.pathak@gmail.com` with `email_verified: false` writing `/kbSettings/global` → DENIED.
3. **Cross-user profile read**: User B calling `get` on `/users/userA/profile/info` → DENIED.
4. **Cross-user session list**: User B calling `list` on `/users/userA/sessions` → DENIED.
5. **Cross-user message injection**: User B calling `create` on `/users/userA/sessions/s1/messages/m1` → DENIED.
6. **Self-admin escalation**: User A calling `set` on `/admins/userA` → DENIED.
7. **Ordinary user KB write**: User A calling `create` on `/kbRules/r1` → DENIED.
8. **Ordinary user global instructions edit**: User A calling `update` on `/kbSettings/global` → DENIED.
9. **Owner ID spoofing**: User A creating `/users/userA/sessions/s1` with `ownerId: "userB"` → DENIED.
10. **Immutable field tamper**: User A updating `/users/userA/sessions/s1` changing `createdAt` or `ownerId` → DENIED.
11. **Value poisoning / oversized string**: User A writing 10,000-char `personalInstructions` (> 6,000 limit) → DENIED.
12. **ID poisoning**: Creating `/users/userA/sessions/bad id with spaces` or 200-char ID → DENIED.
