# BanglaSkill Security Specification (Phase 0)

## 1. Data Invariants

1. **Strict Ownership & PII Isolation**: A user document at `/users/{userId}` contains PII (`email`, `displayName`, `photoURL`) and can ONLY be read (`get`), created, or updated by the verified authenticated owner (`request.auth.uid == userId && request.auth.token.email_verified == true`). Blanket `list` on `/users` is forbidden.
2. **Master Gate Parent Integrity**: No subcollection document (`/users/{userId}/settings/preferences`, `/users/{userId}/quizResults/{resultId}`, `/users/{userId}/typingResults/{resultId}`, `/users/{userId}/writingResults/{resultId}`) can be read (`get`), created, updated, or deleted unless the parent `/users/{userId}` document exists.
3. **Immutable Ownership & Timestamps**: `uid` and `createdAt` cannot be modified after creation. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
4. **Immutable Test History**: Completed `quizResults`, `typingResults`, and `writingResults` cannot be modified via `update` after creation (`allow update: if false`). Owners may delete them only when explicitly resetting history.
5. **Strict Key & Size Enforcement**: Every document rejects undocumented shadow keys via `hasAll` + `hasOnly` and enforces bounded string lengths and array sizes to prevent Denial-of-Wallet storage abuse.
6. **Verified Identity**: All authenticated reads and writes mandate `request.auth != null && request.auth.token.email_verified == true`.
7. **Secure List Queries**: `allow list` on subcollections checks `resource.data.uid == request.auth.uid` directly without `get()`/`exists()` DB lookups.

## 2. The "Dirty Dozen" Attack Payloads

1. **Identity Spoofing on User Create**: Creating `/users/victim_uid` while signed in as `attacker_uid` or setting `uid: "victim_uid"` inside the document body. -> `PERMISSION_DENIED`
2. **Unverified Email Bypass**: Attempting write with `request.auth.token.email_verified == false`. -> `PERMISSION_DENIED`
3. **Shadow / Ghost Field Injection**: Creating `/users/{uid}` with an undocumented privilege field `isAdmin: true` or `role: "admin"`. -> `PERMISSION_DENIED`
4. **Client Timestamp Forgery**: Creating `/users/{uid}` with backdated `createdAt` instead of `request.time`. -> `PERMISSION_DENIED`
5. **Immortal Field Tampering**: Updating `/users/{uid}` and changing `createdAt` or `uid`. -> `PERMISSION_DENIED`
6. **PII Blanket List Scraping**: Querying `list` on `/users` collection. -> `PERMISSION_DENIED`
7. **Cross-User PII Read**: Reading `/users/{otherUserId}` when signed in as `attacker_uid`. -> `PERMISSION_DENIED`
8. **Orphaned Subcollection Write**: Creating `/users/{uid}/quizResults/qz-1` before `/users/{uid}` exists. -> `PERMISSION_DENIED`
9. **Path ID Poisoning**: Creating `/users/{uid}/typingResults/bad$id/with/slash` or a 200-char ID. -> `PERMISSION_DENIED`
10. **Score / Range Manipulation**: Creating `quizResults` with `scorePercentage: 999` or `totalQuestions: -5`. -> `PERMISSION_DENIED`
11. **Denial-of-Wallet String/Array Bloat**: Creating `writingResults` with 100KB `summary` or 500 `issues`. -> `PERMISSION_DENIED`
12. **Immutable History Mutation**: Attempting `update` on an existing `/users/{uid}/typingResults/{id}` to inflate `wpm`. -> `PERMISSION_DENIED`
