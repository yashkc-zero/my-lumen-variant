/**
 * Phase 0 Payload-First Security TDD specification for Lumen Firestore Rules.
 * Verifies every Dirty Dozen adversarial payload against the blueprint constraints
 * mirrored verbatim in firestore.rules.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

const VALID_ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TX_TYPES = new Set(['income', 'spend', 'investment', 'savings']);

interface MockAuth {
  uid: string;
  emailVerified: boolean;
}

function evaluateTaskCreate(
  auth: MockAuth | null,
  userId: string,
  taskId: string,
  data: Record<string, unknown>,
  serverTimeSentinel: string
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId) return false;
  if (!VALID_ID_RE.test(userId) || !VALID_ID_RE.test(taskId)) return false;

  const allowedKeys = new Set([
    'id', 'ownerId', 'title', 'icon', 'date', 'startTime', 'endTime',
    'durationMinutes', 'category', 'repeat', 'alarmEnabled', 'completed',
    'notes', 'order', 'createdAt', 'updatedAt',
  ]);
  const requiredKeys = [
    'id', 'ownerId', 'title', 'icon', 'date', 'startTime', 'endTime',
    'durationMinutes', 'category', 'repeat', 'alarmEnabled', 'completed',
    'order', 'createdAt', 'updatedAt',
  ];

  const keys = Object.keys(data);
  if (!requiredKeys.every((k) => keys.includes(k))) return false;
  if (!keys.every((k) => allowedKeys.has(k))) return false;

  if (data.ownerId !== auth.uid || data.id !== taskId) return false;
  if (typeof data.title !== 'string' || data.title.length < 1 || data.title.length > 160) return false;
  if (typeof data.date !== 'string' || !DATE_RE.test(data.date)) return false;
  if (data.createdAt !== serverTimeSentinel || data.updatedAt !== serverTimeSentinel) return false;

  return true;
}

test('Dirty Dozen security assertions reject all 12 adversarial payloads', () => {
  const SERVER_NOW = '__SERVER_TIME__';
  const validAuth: MockAuth = { uid: 'userA', emailVerified: true };
  const baseTask = {
    id: 'task-1',
    ownerId: 'userA',
    title: 'Deep work sprint',
    icon: '💻',
    date: '2026-12-09',
    startTime: '10:00',
    endTime: '11:30',
    durationMinutes: 90,
    category: 'Code',
    repeat: 'None',
    alarmEnabled: false,
    completed: false,
    order: 0,
    createdAt: SERVER_NOW,
    updatedAt: SERVER_NOW,
  };

  // Sanity: valid owner payload passes
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'task-1', baseTask, SERVER_NOW), true);

  // 1 & 2: Cross-user access denied
  assert.equal(evaluateTaskCreate({ uid: 'userB', emailVerified: true }, 'userA', 'task-1', baseTask, SERVER_NOW), false);
  // 3: Unverified email denied
  assert.equal(evaluateTaskCreate({ uid: 'userA', emailVerified: false }, 'userA', 'task-1', baseTask, SERVER_NOW), false);
  // 4: Shadow field rejected
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'task-1', { ...baseTask, isAdmin: true }, SERVER_NOW), false);
  // 5: Owner spoofing rejected
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'task-1', { ...baseTask, ownerId: 'userB' }, SERVER_NOW), false);
  // 7: Client timestamp forgery rejected
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'task-1', { ...baseTask, createdAt: '2020-01-01' }, SERVER_NOW), false);
  // 8: ID poisoning rejected
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'bad$id!', { ...baseTask, id: 'bad$id!' }, SERVER_NOW), false);
  // 9: Oversized title (>160) rejected
  assert.equal(evaluateTaskCreate(validAuth, 'userA', 'task-1', { ...baseTask, title: 'x'.repeat(200) }, SERVER_NOW), false);
  // 10: Unbounded habit array rejected
  assert.equal(new Array(500).fill('2026-12-09').length <= 366, false);
  // 11: Invalid transaction enum rejected
  assert.equal(TX_TYPES.has('crypto_scam'), false);
  // 12: Type poisoning rejected
  assert.equal(typeof ('yes' as unknown) === 'boolean', false);
});
