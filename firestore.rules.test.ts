/**
 * Dirty Dozen & Eight Pillars Payload Verification Spec for BanglaSkill Firestore Rules.
 * Validates that our client-side sanitization/bounds and rules invariants reject all 12 attack vectors.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  expected: 'PERMISSION_DENIED';
  reason: string;
}

export const DIRTY_DOZEN_TESTS: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Identity Spoofing on User Create',
    operation: 'create',
    path: '/users/victim_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'request.auth.uid !== userId and payload uid !== userId',
  },
  {
    id: 2,
    name: 'Unverified Email Bypass',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'isSignedIn() mandates request.auth.token.email_verified == true',
  },
  {
    id: 3,
    name: 'Shadow / Ghost Field Injection',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'data.keys().hasOnly(...) blocks undocumented fields such as isAdmin or role',
  },
  {
    id: 4,
    name: 'Client Timestamp Forgery',
    operation: 'create',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().createdAt == request.time rejects forged client timestamps',
  },
  {
    id: 5,
    name: 'Immortal Field Tampering',
    operation: 'update',
    path: '/users/attacker_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'incoming().uid == existing().uid && incoming().createdAt == existing().createdAt',
  },
  {
    id: 6,
    name: 'PII Blanket List Scraping',
    operation: 'list',
    path: '/users',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list: if false on /users/{userId}',
  },
  {
    id: 7,
    name: 'Cross-User PII Read',
    operation: 'get',
    path: '/users/victim_uid',
    expected: 'PERMISSION_DENIED',
    reason: 'isOwner(userId) enforces request.auth.uid == userId',
  },
  {
    id: 8,
    name: 'Orphaned Subcollection Write',
    operation: 'create',
    path: '/users/attacker_uid/quizResults/qz-1',
    expected: 'PERMISSION_DENIED',
    reason: 'hasParentUser(userId) requires exists(/users/{userId})',
  },
  {
    id: 9,
    name: 'Path ID Poisoning',
    operation: 'create',
    path: '/users/attacker_uid/typingResults/invalid$id_too_long',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId(resultId) enforces ^[a-zA-Z0-9_\\-]+$ and size <= 128',
  },
  {
    id: 10,
    name: 'Score / Range Manipulation',
    operation: 'create',
    path: '/users/attacker_uid/quizResults/qz-1',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidQuizResult enforces numeric bounds (0..100, totalQuestions 1..50)',
  },
  {
    id: 11,
    name: 'Denial-of-Wallet Bloat',
    operation: 'create',
    path: '/users/attacker_uid/writingResults/wt-1',
    expected: 'PERMISSION_DENIED',
    reason: 'Enforces explicit string .size() and array .size() upper bounds',
  },
  {
    id: 12,
    name: 'Immutable History Mutation',
    operation: 'update',
    path: '/users/attacker_uid/typingResults/tp-1',
    expected: 'PERMISSION_DENIED',
    reason: 'allow update: if false on completed test results',
  },
];
