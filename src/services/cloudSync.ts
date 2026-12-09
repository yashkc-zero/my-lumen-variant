import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import type {
  DailyHabit,
  DayTemplate,
  DreamItem,
  FocusSessionRecord,
  PlannerSettings,
  PlannerState,
  PlannerTask,
  RecurringRule,
  WalletTransaction,
  WeeklyReviewRecord,
} from '../types';

const DREAM_PHOTO_CACHE_KEY = 'lumen-dream-photos-v1';

export type CloudSyncStatus = 'offline' | 'connecting' | 'synced' | 'syncing' | 'error';

export function loadLocalDreamPhotos(): Record<string, string> {
  try {
    const raw = localStorage.getItem(DREAM_PHOTO_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveLocalDreamPhoto(dreamId: string, photoDataUrl?: string): void {
  try {
    const current = loadLocalDreamPhotos();
    if (photoDataUrl) {
      current[dreamId] = photoDataUrl;
    } else {
      delete current[dreamId];
    }
    localStorage.setItem(DREAM_PHOTO_CACHE_KEY, JSON.stringify(current));
  } catch {
    // Ignore localStorage quota failures for large photo caches
  }
}

function safeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `id-${Date.now()}`;
}

function clampStr(val: string | undefined, max: number, fallback = ''): string {
  const s = (val ?? fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function serializeSettings(userId: string, settings: PlannerSettings, isCreate: boolean): Record<string, unknown> {
  const base: Record<string, unknown> = {
    ownerId: userId,
    userName: clampStr(settings.userName, 60, 'Planner'),
    theme: settings.theme === 'dark' ? 'dark' : 'light',
    accent: ['mint', 'lavender', 'lime', 'pink'].includes(settings.accent) ? settings.accent : 'pink',
    currency: ['INR', 'USD', 'EUR', 'GBP', 'JPY', 'CAD', 'AUD'].includes(settings.currency) ? settings.currency : 'INR',
    startingBalance: Number.isFinite(settings.startingBalance) ? settings.startingBalance : 0,
    walletSetupComplete: Boolean(settings.walletSetupComplete),
    monthlyBudget: Math.max(0, Number.isFinite(settings.monthlyBudget) ? settings.monthlyBudget : 0),
    dayStartHour: Math.max(0, Math.min(23, Math.round(settings.dayStartHour || 8))),
    dayEndHour: Math.max(1, Math.min(24, Math.round(settings.dayEndHour || 20))),
    streakDays: Math.max(0, Math.round(settings.streakDays || 0)),
    alarmSound: ['Morning Radiance', 'Soft Chime', 'Pulse Bell'].includes(settings.alarmSound)
      ? settings.alarmSound
      : 'Morning Radiance',
    weeklyIntention: clampStr(settings.weeklyIntention, 140, ''),
    customTaskCategories: (settings.customTaskCategories ?? []).slice(0, 40).map((c) => clampStr(c, 64)),
    customWalletCategories: settings.customWalletCategories ?? {
      income: [],
      spend: [],
      investment: [],
      savings: [],
    },
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    base.createdAt = serverTimestamp();
  }
  return base;
}

function serializeTask(userId: string, task: PlannerTask, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(task.id);
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    title: clampStr(task.title, 160, 'Untitled task'),
    icon: clampStr(task.icon, 16, 'star'),
    date: task.date,
    startTime: task.startTime,
    endTime: task.endTime,
    durationMinutes: Math.max(1, Math.min(1440, Math.round(task.durationMinutes || 30))),
    category: clampStr(task.category, 48, 'Personal'),
    repeat: ['None', 'Daily', 'Weekly', 'Monthly', 'Custom'].includes(task.repeat) ? task.repeat : 'None',
    alarmEnabled: Boolean(task.alarmEnabled),
    completed: Boolean(task.completed),
    order: Math.max(0, Math.round(task.order || 0)),
    updatedAt: serverTimestamp(),
  };
  if (task.notes && task.notes.trim().length > 0) {
    base.notes = clampStr(task.notes, 500);
  }
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeHabit(userId: string, habit: DailyHabit, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(habit.id);
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    title: clampStr(habit.title, 80, 'Daily habit'),
    icon: clampStr(habit.icon, 16, 'zap'),
    color: clampStr(habit.color, 16, '#80EFE6'),
    completedDates: (habit.completedDates ?? []).slice(-366),
    freezeDates: (habit.freezeDates ?? []).slice(-60),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeTemplate(userId: string, template: DayTemplate, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(template.id);
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    name: clampStr(template.name, 80, 'Day Template'),
    icon: clampStr(template.icon, 16, 'clipboard'),
    color: clampStr(template.color, 16, '#FCE166'),
    blocks: (template.blocks ?? []).slice(0, 20).map((b) => ({
      title: clampStr(b.title, 160, 'Block'),
      icon: clampStr(b.icon, 16, 'star'),
      startTime: b.startTime,
      endTime: b.endTime,
      durationMinutes: Math.max(1, Math.min(1440, Math.round(b.durationMinutes || 30))),
      category: clampStr(b.category, 48, 'Personal'),
      alarmEnabled: Boolean(b.alarmEnabled),
      ...(b.notes ? { notes: clampStr(b.notes, 300) } : {}),
    })),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeTransaction(userId: string, tx: WalletTransaction, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(tx.id);
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    type: ['income', 'spend', 'investment', 'savings'].includes(tx.type) ? tx.type : 'spend',
    amount: Math.max(0.01, Number(tx.amount) || 0.01),
    description: clampStr(tx.description, 160, 'Entry'),
    category: clampStr(tx.category, 48, 'Other'),
    date: tx.date,
    updatedAt: serverTimestamp(),
  };
  if (tx.linkedDreamId) {
    base.linkedDreamId = safeDocId(tx.linkedDreamId);
  }
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeRecurringRule(userId: string, rule: RecurringRule, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(rule.id);
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    title: clampStr(rule.title, 100, 'Recurring'),
    type: ['income', 'spend', 'investment', 'savings'].includes(rule.type) ? rule.type : 'spend',
    amount: Math.max(0.01, Number(rule.amount) || 0.01),
    category: clampStr(rule.category, 48, 'Other'),
    dayOfMonth: Math.max(1, Math.min(31, Math.round(rule.dayOfMonth || 1))),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeDream(userId: string, dream: DreamItem, isCreate: boolean): Record<string, unknown> {
  const id = safeDocId(dream.id);
  const validCategories = ['Travel', 'Adventure', 'Food', 'Culture', 'Sports', 'Learning', 'Social', 'Personal'];
  const base: Record<string, unknown> = {
    id,
    ownerId: userId,
    title: clampStr(dream.title, 160, 'New Dream'),
    category: validCategories.includes(dream.category) ? dream.category : 'Personal',
    targetCost: Math.max(0, Number(dream.targetCost) || 0),
    priority: ['someday', 'soon', 'urgent'].includes(dream.priority) ? dream.priority : 'someday',
    cardColor: clampStr(dream.cardColor, 16, '#FF94C2'),
    done: Boolean(dream.done),
    updatedAt: serverTimestamp(),
  };
  if (dream.description && dream.description.trim()) {
    base.description = clampStr(dream.description, 500);
  }
  if (dream.deadline && dream.deadline.trim()) {
    base.deadline = clampStr(dream.deadline, 10);
  }
  if (dream.location && dream.location.trim()) {
    base.location = clampStr(dream.location, 120);
  }
  if (typeof dream.latitude === 'number' && Number.isFinite(dream.latitude)) {
    base.latitude = Math.max(-90, Math.min(90, dream.latitude));
  }
  if (typeof dream.longitude === 'number' && Number.isFinite(dream.longitude)) {
    base.longitude = Math.max(-180, Math.min(180, dream.longitude));
  }
  if (dream.nextStep && dream.nextStep.trim()) {
    base.nextStep = clampStr(dream.nextStep, 200);
  }
  // Never store photoDataUrl in Firestore (keep in localStorage cache only!)
  if (isCreate) base.createdAt = serverTimestamp();
  return base;
}

function serializeFocusSession(userId: string, record: FocusSessionRecord): Record<string, unknown> {
  const id = safeDocId(record.id);
  return {
    id,
    ownerId: userId,
    label: clampStr(record.label, 120, 'Focus session'),
    mode: ['focus', 'short-break', 'long-break'].includes(record.mode) ? record.mode : 'focus',
    durationMinutes: Math.max(0, Math.min(600, Math.round(record.durationMinutes || 0))),
    elapsedSeconds: Math.max(0, Math.min(36000, Math.round(record.elapsedSeconds || 0))),
    completedAt: record.completedAt,
    createdAt: serverTimestamp(),
  };
}

function serializeWeeklyReview(userId: string, review: WeeklyReviewRecord): Record<string, unknown> {
  const id = safeDocId(review.id);
  return {
    id,
    ownerId: userId,
    weekStartKey: review.weekStartKey,
    weekEndKey: review.weekEndKey,
    intention: clampStr(review.intention, 160, ''),
    tasksCompleted: Math.max(0, Math.round(review.tasksCompleted || 0)),
    tasksTotal: Math.max(0, Math.round(review.tasksTotal || 0)),
    focusMinutes: Math.max(0, Math.round(review.focusMinutes || 0)),
    habitsHitPercent: Math.max(0, Math.min(100, Math.round(review.habitsHitPercent || 0))),
    moneySpent: Math.max(0, Number(review.moneySpent) || 0),
    dreamSaved: Math.max(0, Number(review.dreamSaved) || 0),
    createdAt: serverTimestamp(),
  };
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutCloud(): Promise<void> {
  await signOut(auth);
}

/**
 * Ensures the user's cloud workspace exists. If it doesn't exist yet,
 * seeds it atomically in a single WriteBatch from the current local PlannerState.
 */
export async function ensureCloudWorkspaceBootstrapped(
  userId: string,
  localState: PlannerState
): Promise<boolean> {
  const userRef = doc(db, 'users', userId);
  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) return false;

    const batch = writeBatch(db);
    batch.set(userRef, serializeSettings(userId, localState.settings, true));

    for (const task of localState.tasks.slice(0, 80)) {
      const id = safeDocId(task.id);
      batch.set(doc(db, 'users', userId, 'tasks', id), serializeTask(userId, task, true));
    }
    for (const habit of localState.habits.slice(0, 30)) {
      const id = safeDocId(habit.id);
      batch.set(doc(db, 'users', userId, 'habits', id), serializeHabit(userId, habit, true));
    }
    for (const tpl of localState.templates.slice(0, 20)) {
      const id = safeDocId(tpl.id);
      batch.set(doc(db, 'users', userId, 'templates', id), serializeTemplate(userId, tpl, true));
    }
    for (const tx of localState.transactions.slice(0, 80)) {
      const id = safeDocId(tx.id);
      batch.set(doc(db, 'users', userId, 'transactions', id), serializeTransaction(userId, tx, true));
    }
    for (const rule of localState.recurringRules.slice(0, 30)) {
      const id = safeDocId(rule.id);
      batch.set(doc(db, 'users', userId, 'recurringRules', id), serializeRecurringRule(userId, rule, true));
    }
    for (const dream of localState.dreams.slice(0, 60)) {
      const id = safeDocId(dream.id);
      if (dream.photoDataUrl) saveLocalDreamPhoto(id, dream.photoDataUrl);
      batch.set(doc(db, 'users', userId, 'dreams', id), serializeDream(userId, dream, true));
    }
    for (const fh of localState.focusHistory.slice(0, 50)) {
      const id = safeDocId(fh.id);
      batch.set(doc(db, 'users', userId, 'focusHistory', id), serializeFocusSession(userId, fh));
    }
    for (const rev of localState.weeklyReviews.slice(0, 20)) {
      const id = safeDocId(rev.id);
      batch.set(doc(db, 'users', userId, 'weeklyReviews', id), serializeWeeklyReview(userId, rev));
    }

    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
  }
}

export interface WorkspaceSnapshotCallbacks {
  onSettings: (settings: Partial<PlannerSettings>) => void;
  onTasks: (tasks: PlannerTask[]) => void;
  onHabits: (habits: DailyHabit[]) => void;
  onTemplates: (templates: DayTemplate[]) => void;
  onTransactions: (transactions: WalletTransaction[]) => void;
  onRecurringRules: (rules: RecurringRule[]) => void;
  onDreams: (dreams: DreamItem[]) => void;
  onFocusHistory: (history: FocusSessionRecord[]) => void;
  onWeeklyReviews: (reviews: WeeklyReviewRecord[]) => void;
  onSynced?: () => void;
  onError?: (err: unknown) => void;
}

export function subscribeToUserWorkspace(
  userId: string,
  cb: WorkspaceSnapshotCallbacks
): Unsubscribe {
  const unsubs: Unsubscribe[] = [];
  const handleErr = (path: string) => (err: unknown) => {
    cb.onError?.(err);
    try {
      handleFirestoreError(err, OperationType.LIST, path);
    } catch (e) {
      console.error(e);
    }
  };

  // Root settings doc
  unsubs.push(
    onSnapshot(
      doc(db, 'users', userId),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        cb.onSettings({
          userName: typeof d.userName === 'string' ? d.userName : undefined,
          theme: d.theme === 'dark' ? 'dark' : 'light',
          accent: d.accent,
          currency: d.currency,
          startingBalance: typeof d.startingBalance === 'number' ? d.startingBalance : 0,
          walletSetupComplete: Boolean(d.walletSetupComplete),
          monthlyBudget: typeof d.monthlyBudget === 'number' ? d.monthlyBudget : 15000,
          dayStartHour: typeof d.dayStartHour === 'number' ? d.dayStartHour : 8,
          dayEndHour: typeof d.dayEndHour === 'number' ? d.dayEndHour : 20,
          streakDays: typeof d.streakDays === 'number' ? d.streakDays : 0,
          alarmSound: d.alarmSound ?? 'Morning Radiance',
          weeklyIntention: typeof d.weeklyIntention === 'string' ? d.weeklyIntention : '',
          customTaskCategories: Array.isArray(d.customTaskCategories) ? d.customTaskCategories : [],
          customWalletCategories: d.customWalletCategories ?? {
            income: [],
            spend: [],
            investment: [],
            savings: [],
          },
        });
        cb.onSynced?.();
      },
      handleErr(`users/${userId}`)
    )
  );

  const subQuery = (sub: string) =>
    query(collection(db, 'users', userId, sub), where('ownerId', '==', userId), limit(100));

  unsubs.push(
    onSnapshot(
      subQuery('tasks'),
      (snap) => {
        const items: PlannerTask[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            icon: String(d.icon ?? 'star'),
            date: String(d.date ?? ''),
            startTime: String(d.startTime ?? '09:00'),
            endTime: String(d.endTime ?? '09:30'),
            durationMinutes: Number(d.durationMinutes ?? 30),
            category: String(d.category ?? 'Personal'),
            repeat: d.repeat ?? 'None',
            alarmEnabled: Boolean(d.alarmEnabled),
            completed: Boolean(d.completed),
            notes: typeof d.notes === 'string' ? d.notes : undefined,
            order: Number(d.order ?? 0),
          };
        });
        cb.onTasks(items);
        cb.onSynced?.();
      },
      handleErr(`users/${userId}/tasks`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('habits'),
      (snap) => {
        const items: DailyHabit[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            icon: String(d.icon ?? 'zap'),
            color: String(d.color ?? '#80EFE6'),
            completedDates: Array.isArray(d.completedDates) ? d.completedDates : [],
            freezeDates: Array.isArray(d.freezeDates) ? d.freezeDates : [],
          };
        });
        cb.onHabits(items);
      },
      handleErr(`users/${userId}/habits`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('templates'),
      (snap) => {
        const items: DayTemplate[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            name: String(d.name ?? ''),
            icon: String(d.icon ?? 'clipboard'),
            color: String(d.color ?? '#FCE166'),
            blocks: Array.isArray(d.blocks) ? d.blocks : [],
          };
        });
        cb.onTemplates(items);
      },
      handleErr(`users/${userId}/templates`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('transactions'),
      (snap) => {
        const items: WalletTransaction[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            type: d.type ?? 'spend',
            amount: Number(d.amount ?? 0),
            description: String(d.description ?? ''),
            category: String(d.category ?? 'Other'),
            date: String(d.date ?? ''),
            linkedDreamId: typeof d.linkedDreamId === 'string' ? d.linkedDreamId : undefined,
          };
        });
        cb.onTransactions(items.sort((a, b) => b.date.localeCompare(a.date)));
      },
      handleErr(`users/${userId}/transactions`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('recurringRules'),
      (snap) => {
        const items: RecurringRule[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            type: d.type ?? 'spend',
            amount: Number(d.amount ?? 0),
            category: String(d.category ?? 'Other'),
            dayOfMonth: Number(d.dayOfMonth ?? 1),
          };
        });
        cb.onRecurringRules(items);
      },
      handleErr(`users/${userId}/recurringRules`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('dreams'),
      (snap) => {
        const photoCache = loadLocalDreamPhotos();
        const items: DreamItem[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            title: String(d.title ?? ''),
            description: typeof d.description === 'string' ? d.description : undefined,
            category: d.category ?? 'Personal',
            deadline: typeof d.deadline === 'string' ? d.deadline : undefined,
            targetCost: Number(d.targetCost ?? 0),
            location: typeof d.location === 'string' ? d.location : undefined,
            latitude: typeof d.latitude === 'number' ? d.latitude : undefined,
            longitude: typeof d.longitude === 'number' ? d.longitude : undefined,
            photoDataUrl: photoCache[docSnap.id],
            priority: d.priority ?? 'someday',
            cardColor: String(d.cardColor ?? '#FF94C2'),
            done: Boolean(d.done),
            nextStep: typeof d.nextStep === 'string' ? d.nextStep : undefined,
          };
        });
        cb.onDreams(items);
      },
      handleErr(`users/${userId}/dreams`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('focusHistory'),
      (snap) => {
        const items: FocusSessionRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            label: String(d.label ?? 'Focus session'),
            mode: d.mode ?? 'focus',
            durationMinutes: Number(d.durationMinutes ?? 0),
            elapsedSeconds: Number(d.elapsedSeconds ?? 0),
            completedAt: String(d.completedAt ?? ''),
          };
        });
        cb.onFocusHistory(items.sort((a, b) => b.completedAt.localeCompare(a.completedAt)));
      },
      handleErr(`users/${userId}/focusHistory`)
    )
  );

  unsubs.push(
    onSnapshot(
      subQuery('weeklyReviews'),
      (snap) => {
        const items: WeeklyReviewRecord[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            weekStartKey: String(d.weekStartKey ?? ''),
            weekEndKey: String(d.weekEndKey ?? ''),
            intention: String(d.intention ?? ''),
            tasksCompleted: Number(d.tasksCompleted ?? 0),
            tasksTotal: Number(d.tasksTotal ?? 0),
            focusMinutes: Number(d.focusMinutes ?? 0),
            habitsHitPercent: Number(d.habitsHitPercent ?? 0),
            moneySpent: Number(d.moneySpent ?? 0),
            dreamSaved: Number(d.dreamSaved ?? 0),
            createdAt: typeof d.weekEndKey === 'string' ? d.weekEndKey : '',
          };
        });
        cb.onWeeklyReviews(items.sort((a, b) => b.weekEndKey.localeCompare(a.weekEndKey)));
      },
      handleErr(`users/${userId}/weeklyReviews`)
    )
  );

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

// Per-document CRUD helpers (quota-efficient, rule-compliant)
export async function syncSettingsDoc(userId: string, settings: PlannerSettings): Promise<void> {
  const ref = doc(db, 'users', userId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeSettings(userId, settings, false);
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeSettings(userId, settings, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function upsertTaskDoc(userId: string, task: PlannerTask): Promise<void> {
  const id = safeDocId(task.id);
  const ref = doc(db, 'users', userId, 'tasks', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeTask(userId, task, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeTask(userId, task, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/tasks/${id}`);
  }
}

export async function deleteTaskDoc(userId: string, taskId: string): Promise<void> {
  const id = safeDocId(taskId);
  try {
    await deleteDoc(doc(db, 'users', userId, 'tasks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/tasks/${id}`);
  }
}

export async function upsertHabitDoc(userId: string, habit: DailyHabit): Promise<void> {
  const id = safeDocId(habit.id);
  const ref = doc(db, 'users', userId, 'habits', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeHabit(userId, habit, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeHabit(userId, habit, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/habits/${id}`);
  }
}

export async function deleteHabitDoc(userId: string, habitId: string): Promise<void> {
  const id = safeDocId(habitId);
  try {
    await deleteDoc(doc(db, 'users', userId, 'habits', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/habits/${id}`);
  }
}

export async function upsertTemplateDoc(userId: string, template: DayTemplate): Promise<void> {
  const id = safeDocId(template.id);
  const ref = doc(db, 'users', userId, 'templates', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeTemplate(userId, template, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeTemplate(userId, template, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/templates/${id}`);
  }
}

export async function deleteTemplateDoc(userId: string, templateId: string): Promise<void> {
  const id = safeDocId(templateId);
  try {
    await deleteDoc(doc(db, 'users', userId, 'templates', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/templates/${id}`);
  }
}

export async function upsertTransactionDoc(userId: string, tx: WalletTransaction): Promise<void> {
  const id = safeDocId(tx.id);
  const ref = doc(db, 'users', userId, 'transactions', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeTransaction(userId, tx, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeTransaction(userId, tx, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/transactions/${id}`);
  }
}

export async function deleteTransactionDoc(userId: string, txId: string): Promise<void> {
  const id = safeDocId(txId);
  try {
    await deleteDoc(doc(db, 'users', userId, 'transactions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/transactions/${id}`);
  }
}

export async function upsertRecurringRuleDoc(userId: string, rule: RecurringRule): Promise<void> {
  const id = safeDocId(rule.id);
  const ref = doc(db, 'users', userId, 'recurringRules', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeRecurringRule(userId, rule, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeRecurringRule(userId, rule, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/recurringRules/${id}`);
  }
}

export async function deleteRecurringRuleDoc(userId: string, ruleId: string): Promise<void> {
  const id = safeDocId(ruleId);
  try {
    await deleteDoc(doc(db, 'users', userId, 'recurringRules', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/recurringRules/${id}`);
  }
}

export async function upsertDreamDoc(userId: string, dream: DreamItem): Promise<void> {
  const id = safeDocId(dream.id);
  if (dream.photoDataUrl) {
    saveLocalDreamPhoto(id, dream.photoDataUrl);
  }
  const ref = doc(db, 'users', userId, 'dreams', id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const payload = serializeDream(userId, dream, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(ref, payload);
    } else {
      await setDoc(ref, serializeDream(userId, dream, true));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}/dreams/${id}`);
  }
}

export async function deleteDreamDoc(userId: string, dreamId: string): Promise<void> {
  const id = safeDocId(dreamId);
  saveLocalDreamPhoto(id, undefined);
  try {
    await deleteDoc(doc(db, 'users', userId, 'dreams', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${userId}/dreams/${id}`);
  }
}

export async function createFocusSessionDoc(userId: string, record: FocusSessionRecord): Promise<void> {
  const id = safeDocId(record.id);
  try {
    await setDoc(doc(db, 'users', userId, 'focusHistory', id), serializeFocusSession(userId, record));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${userId}/focusHistory/${id}`);
  }
}

export async function createWeeklyReviewDoc(userId: string, review: WeeklyReviewRecord): Promise<void> {
  const id = safeDocId(review.id);
  try {
    await setDoc(doc(db, 'users', userId, 'weeklyReviews', id), serializeWeeklyReview(userId, review));
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${userId}/weeklyReviews/${id}`);
  }
}

const ALL_SUBCOLLECTIONS = [
  'tasks',
  'habits',
  'templates',
  'transactions',
  'recurringRules',
  'dreams',
  'focusHistory',
  'weeklyReviews',
] as const;

export interface CloudErrorDetail {
  message: string;
  code: string;
  domainToAuthorize?: string;
}

export function formatCloudSyncError(err: unknown): CloudErrorDetail {
  const code =
    typeof err === 'object' && err !== null && 'code' in err && typeof (err as { code?: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const combined = `${code} ${rawMessage}`.toLowerCase();
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  if (combined.includes('unauthorized-domain')) {
    return {
      code: code || 'auth/unauthorized-domain',
      domainToAuthorize: host || undefined,
      message: `This domain (${host}) is not authorized in your Firebase project yet. Add it in Firebase Console → Authentication → Settings → Authorized domains.`,
    };
  }
  if (combined.includes('operation-not-allowed')) {
    return {
      code: code || 'auth/operation-not-allowed',
      message:
        'Google Sign-In is turned off in Firebase. Open Firebase Console → Authentication → Sign-in method → enable Google.',
    };
  }
  if (combined.includes('popup-blocked')) {
    return {
      code: code || 'auth/popup-blocked',
      message: 'Your browser blocked the Google sign-in popup. Allow popups for this site and click Connect again.',
    };
  }
  if (combined.includes('permission-denied') || combined.includes('missing or insufficient permissions')) {
    return {
      code: code || 'permission-denied',
      message:
        'Signed in, but Firestore denied access. Open Firebase Console → Firestore Database → Rules and publish your firestore.rules.',
    };
  }
  if (combined.includes('not-found') || combined.includes('database') && combined.includes('does not exist')) {
    return {
      code: code || 'not-found',
      message:
        'Signed in, but Firestore Database is not created yet in your Firebase project. Create it in Firebase Console → Firestore Database.',
    };
  }
  if (combined.includes('network-request-failed') || combined.includes('offline')) {
    return {
      code: code || 'network-error',
      message: 'Could not reach Firebase right now — check your internet connection. Your data stays saved locally.',
    };
  }
  return {
    code: code || 'unknown',
    message: code
      ? `Cloud sync error (${code}). Your data remains safely saved on this device.`
      : 'Could not complete Google cloud sync. Your data remains safely saved on this device.',
  };
}

export async function replaceUserCloudWorkspace(
  userId: string,
  nextState: PlannerState
): Promise<void> {
  try {
    const deleteBatch = writeBatch(db);
    for (const sub of ALL_SUBCOLLECTIONS) {
      const snap = await getDocs(
        query(collection(db, 'users', userId, sub), where('ownerId', '==', userId), limit(100))
      );
      snap.docs.forEach((d) => deleteBatch.delete(d.ref));
    }
    await deleteBatch.commit();

    const userRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userRef);

    const writeB = writeBatch(db);
    if (userSnap.exists()) {
      const payload = serializeSettings(userId, nextState.settings, false);
      delete payload.ownerId;
      writeB.update(userRef, payload);
    } else {
      writeB.set(userRef, serializeSettings(userId, nextState.settings, true));
    }

    for (const task of nextState.tasks.slice(0, 80)) {
      const id = safeDocId(task.id);
      writeB.set(doc(db, 'users', userId, 'tasks', id), serializeTask(userId, task, true));
    }
    for (const habit of nextState.habits.slice(0, 30)) {
      const id = safeDocId(habit.id);
      writeB.set(doc(db, 'users', userId, 'habits', id), serializeHabit(userId, habit, true));
    }
    for (const tpl of nextState.templates.slice(0, 20)) {
      const id = safeDocId(tpl.id);
      writeB.set(doc(db, 'users', userId, 'templates', id), serializeTemplate(userId, tpl, true));
    }
    for (const tx of nextState.transactions.slice(0, 80)) {
      const id = safeDocId(tx.id);
      writeB.set(doc(db, 'users', userId, 'transactions', id), serializeTransaction(userId, tx, true));
    }
    for (const rule of nextState.recurringRules.slice(0, 30)) {
      const id = safeDocId(rule.id);
      writeB.set(doc(db, 'users', userId, 'recurringRules', id), serializeRecurringRule(userId, rule, true));
    }
    for (const dream of nextState.dreams.slice(0, 60)) {
      const id = safeDocId(dream.id);
      if (dream.photoDataUrl) saveLocalDreamPhoto(id, dream.photoDataUrl);
      writeB.set(doc(db, 'users', userId, 'dreams', id), serializeDream(userId, dream, true));
    }
    for (const fh of nextState.focusHistory.slice(0, 50)) {
      const id = safeDocId(fh.id);
      writeB.set(doc(db, 'users', userId, 'focusHistory', id), serializeFocusSession(userId, fh));
    }
    for (const rev of nextState.weeklyReviews.slice(0, 20)) {
      const id = safeDocId(rev.id);
      writeB.set(doc(db, 'users', userId, 'weeklyReviews', id), serializeWeeklyReview(userId, rev));
    }
    await writeB.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${userId}`);
  }
}


