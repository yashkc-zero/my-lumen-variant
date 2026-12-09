import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Clock,
  Home,
  Menu,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  User,
  X,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase';
import {
  createFocusSessionDoc,
  createWeeklyReviewDoc,
  deleteDreamDoc,
  deleteHabitDoc,
  deleteRecurringRuleDoc,
  deleteTaskDoc,
  deleteTemplateDoc,
  deleteTransactionDoc,
  ensureCloudWorkspaceBootstrapped,
  formatCloudSyncError,
  replaceUserCloudWorkspace,
  signInWithGoogle,
  signOutCloud,
  subscribeToUserWorkspace,
  syncSettingsDoc,
  upsertDreamDoc,
  upsertHabitDoc,
  upsertRecurringRuleDoc,
  upsertTaskDoc,
  upsertTemplateDoc,
  upsertTransactionDoc,
  type CloudErrorDetail,
  type CloudSyncStatus,
} from './services/cloudSync';
import type {
  CoreTab,
  DailyHabit,
  DayTemplate,
  DreamItem,
  FocusSessionRecord,
  PlannerSettings,
  PlannerState,
  PlannerTask,
  RecurringRule,
  SatelliteSpace,
  WalletTransaction,
  WeeklyReviewRecord,
} from './types';
import { createEmptyPlannerState, createInitialPlannerState } from './data/seedData';
import {
  buildTasksFromTemplate,
  computeWalletTotals,
  formatTimerClock,
  offsetDateKeyFrom,
  reorderTasks,
  toDateKey,
} from './utils/plannerLogic';
import type { PostcardPayload } from './utils/postcardCanvas';
import { spawnTapRipple } from './utils/tapRipple';
import { TodayView } from './components/TodayView';
import { CalendarView } from './components/CalendarView';
import { StatsView } from './components/StatsView';
import { WalletView } from './components/WalletView';
import { FocusView, type FocusMode } from './components/FocusView';
import { DreamsView } from './components/DreamsView';
import { WeeklyReviewView } from './components/WeeklyReviewView';
import { MeView, type CloudUserInfo } from './components/MeView';
import { TaskModal } from './components/TaskModal';
import { TemplatesModal } from './components/TemplatesModal';
import { PostcardModal } from './components/PostcardModal';
import { SpacesMenu } from './components/SpacesMenu';
import { ConfirmDialog, type ConfirmDialogState } from './components/ConfirmDialog';
import { OfflineIndicator } from './components/PWAControls';

const STORAGE_KEY = 'lumen_daily_planner_state_v2';
const CORE_TAB_ORDER: CoreTab[] = ['today', 'calendar', 'stats', 'me'];

function loadPlannerState(): PlannerState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialPlannerState();
    const parsed = JSON.parse(raw) as Partial<PlannerState>;
    const fallback = createInitialPlannerState();
    return {
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : fallback.tasks,
      habits: Array.isArray(parsed.habits) ? parsed.habits : fallback.habits,
      templates: Array.isArray(parsed.templates) ? parsed.templates : fallback.templates,
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : fallback.transactions,
      recurringRules: Array.isArray(parsed.recurringRules)
        ? parsed.recurringRules
        : fallback.recurringRules,
      dreams: Array.isArray(parsed.dreams) ? parsed.dreams : fallback.dreams,
      focusHistory: Array.isArray(parsed.focusHistory) ? parsed.focusHistory : fallback.focusHistory,
      weeklyReviews: Array.isArray(parsed.weeklyReviews) ? parsed.weeklyReviews : fallback.weeklyReviews,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
        weeklyIntention:
          typeof parsed.settings?.weeklyIntention === 'string'
            ? parsed.settings.weeklyIntention
            : fallback.settings.weeklyIntention,
        customTaskCategories: Array.isArray(parsed.settings?.customTaskCategories)
          ? parsed.settings.customTaskCategories
          : fallback.settings.customTaskCategories,
        customWalletCategories: {
          ...fallback.settings.customWalletCategories,
          ...(parsed.settings?.customWalletCategories ?? {}),
        },
      },
    };
  } catch {
    return createInitialPlannerState();
  }
}

export function App() {
  const [state, setState] = useState<PlannerState>(() => loadPlannerState());
  const stateRef = useRef<PlannerState>(state);
  stateRef.current = state;

  const [activeTab, setActiveTab] = useState<CoreTab>('today');
  const [tabDirection, setTabDirection] = useState<'right' | 'left'>('right');
  const [spacesMenuOpen, setSpacesMenuOpen] = useState(false);

  // Full-screen slide-push satellite space state (Wallet, Dream Jar, Focus, Weekly Review)
  const [activeSpace, setActiveSpace] = useState<SatelliteSpace | null>(null);
  const [isSpaceClosing, setIsSpaceClosing] = useState(false);
  const closeTimeoutRef = useRef<number | null>(null);

  // Global modals
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDate, setTaskModalDate] = useState(() => toDateKey(new Date()));
  const [templatesModalDate, setTemplatesModalDate] = useState<string | null>(null);
  const [postcardPayload, setPostcardPayload] = useState<PostcardPayload | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [undoToast, setUndoToast] = useState<{
    id: number;
    message: string;
    onUndo: () => void;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const pushUndoToast = useCallback((message: string, onUndo: () => void, durationMs = 6500) => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current);
    const toastId = Date.now();
    setUndoToast({ id: toastId, message, onUndo });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoToast((curr) => (curr?.id === toastId ? null : curr));
      undoTimerRef.current = null;
    }, durationMs);
  }, []);

  const dismissUndoToast = useCallback(() => {
    if (undoTimerRef.current) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setUndoToast(null);
  }, []);

  // Firebase Live Cloud Sync state
  const [cloudUser, setCloudUser] = useState<CloudUserInfo | null>(null);
  const [cloudStatus, setCloudStatus] = useState<CloudSyncStatus>('offline');
  const [cloudError, setCloudError] = useState<CloudErrorDetail | null>(null);
  const settingsDebounceRef = useRef<number | null>(null);
  const cloudUidRef = useRef<string | null>(null);
  cloudUidRef.current = cloudUser?.uid ?? null;

  // Persistent Focus Timer state
  const [focusMode, setFocusMode] = useState<FocusMode>('focus');
  const [focusSessionName, setFocusSessionName] = useState('');
  const [focusTotalSec, setFocusTotalSec] = useState(25 * 60);
  const [focusRemainingSec, setFocusRemainingSec] = useState(25 * 60);
  const [focusRunning, setFocusRunning] = useState(false);
  const [focusHasSession, setFocusHasSession] = useState(false);

  const todayKey = useMemo(() => toDateKey(new Date()), []);

  const runCloudOp = useCallback((op: (uid: string) => Promise<void>) => {
    const uid = cloudUidRef.current;
    if (!uid) return;
    setCloudStatus('syncing');
    op(uid)
      .then(() => {
        setCloudStatus('synced');
        setCloudError(null);
      })
      .catch((err) => {
        console.error('Cloud sync write error:', err);
        setCloudStatus('error');
        setCloudError(formatCloudSyncError(err));
      });
  }, []);

  // Firebase Auth listener + live Firestore subscription
  useEffect(() => {
    let unsubWorkspace: (() => void) | null = null;
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubWorkspace) {
        unsubWorkspace();
        unsubWorkspace = null;
      }

      if (!user) {
        setCloudUser(null);
        setCloudStatus('offline');
        setCloudError(null);
        return;
      }

      setCloudUser({
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoURL: user.photoURL,
      });
      setCloudStatus('connecting');
      setCloudError(null);

      try {
        await ensureCloudWorkspaceBootstrapped(user.uid, stateRef.current);
        unsubWorkspace = subscribeToUserWorkspace(user.uid, {
          onSettings: (remoteSettings) => {
            setState((prev) => ({
              ...prev,
              settings: { ...prev.settings, ...remoteSettings },
            }));
          },
          onTasks: (tasks) => setState((prev) => ({ ...prev, tasks })),
          onHabits: (habits) => setState((prev) => ({ ...prev, habits })),
          onTemplates: (templates) => setState((prev) => ({ ...prev, templates })),
          onTransactions: (transactions) => setState((prev) => ({ ...prev, transactions })),
          onRecurringRules: (recurringRules) => setState((prev) => ({ ...prev, recurringRules })),
          onDreams: (dreams) => setState((prev) => ({ ...prev, dreams })),
          onFocusHistory: (focusHistory) => setState((prev) => ({ ...prev, focusHistory })),
          onWeeklyReviews: (weeklyReviews) => setState((prev) => ({ ...prev, weeklyReviews })),
          onSynced: () => {
            setCloudStatus('synced');
            setCloudError(null);
          },
          onError: (err) => {
            setCloudStatus('error');
            setCloudError(formatCloudSyncError(err));
          },
        });
      } catch (err) {
        console.error('Cloud bootstrap failed:', err);
        setCloudStatus('error');
        setCloudError(formatCloudSyncError(err));
      }
    });

    return () => {
      unsubAuth();
      if (unsubWorkspace) unsubWorkspace();
      if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
    };
  }, []);

  const handleSignInGoogle = async () => {
    setCloudStatus('connecting');
    setCloudError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code ?? '')
          : '';
      const msg = err instanceof Error ? err.message : '';
      setCloudStatus('offline');
      if (code.includes('popup-closed') || code.includes('cancelled-popup') || msg.includes('popup-closed')) {
        setCloudError(null);
      } else {
        setCloudError(formatCloudSyncError(err));
      }
    }
  };

  const handleSignOutGoogle = async () => {
    try {
      await signOutCloud();
    } catch (err) {
      setCloudError(formatCloudSyncError(err));
    }
  };

  const switchCoreTab = (next: CoreTab) => {
    if (next === activeTab) return;
    const prevIdx = CORE_TAB_ORDER.indexOf(activeTab);
    const nextIdx = CORE_TAB_ORDER.indexOf(next);
    setTabDirection(nextIdx >= prevIdx ? 'right' : 'left');
    setActiveTab(next);
  };

  const openSpace = useCallback((space: SatelliteSpace) => {
    if (closeTimeoutRef.current) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setIsSpaceClosing(false);
    setActiveSpace(space);
  }, []);

  const closeSpace = useCallback(() => {
    if (!activeSpace || isSpaceClosing) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setActiveSpace(null);
      setIsSpaceClosing(false);
      return;
    }
    setIsSpaceClosing(true);
    closeTimeoutRef.current = window.setTimeout(() => {
      setActiveSpace(null);
      setIsSpaceClosing(false);
      closeTimeoutRef.current = null;
    }, 220);
  }, [activeSpace, isSpaceClosing]);

  // Close satellite space on Escape if no inner modal is open
  useEffect(() => {
    if (!activeSpace) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) {
        closeSpace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSpace, closeSpace]);

  // Persist state to localStorage (offline-first cache)
  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage unavailable
    }
  }, [state]);

  // Apply Light/Dark and Accent color on <html>
  useEffect(() => {
    const root = document.documentElement;
    const isDark = state.settings.theme === 'dark';
    root.classList.toggle('dark', isDark);
    root.setAttribute('data-accent', state.settings.accent);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#121214' : '#B4A4FF');
    }
  }, [state.settings.theme, state.settings.accent]);

  // Focus timer interval
  useEffect(() => {
    if (!focusRunning) return;
    const interval = window.setInterval(() => {
      setFocusRemainingSec((prev) => {
        if (prev <= 1) {
          setFocusRunning(false);
          const completedLabel =
            focusSessionName.trim() ||
            `${Math.round(focusTotalSec / 60)} min ${focusMode === 'focus' ? 'Focus' : 'Break'}`;
          const newRecord: FocusSessionRecord = {
            id: `fh-${Date.now()}`,
            label: completedLabel,
            mode: focusMode,
            durationMinutes: Math.round(focusTotalSec / 60),
            elapsedSeconds: focusTotalSec,
            completedAt: toDateKey(new Date()),
          };
          setState((s) => ({
            ...s,
            focusHistory: [newRecord, ...s.focusHistory],
          }));
          runCloudOp((uid) => createFocusSessionDoc(uid, newRecord));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [focusRunning, focusMode, focusSessionName, focusTotalSec, runCloudOp]);

  const walletTotals = useMemo(
    () =>
      computeWalletTotals(
        state.settings.startingBalance,
        state.transactions,
        state.settings.monthlyBudget
      ),
    [state.settings.startingBalance, state.transactions, state.settings.monthlyBudget]
  );

  // Settings handler (debounced cloud write >= 1000ms for Free Tier quota safety)
  const handleUpdateSettings = (patch: Partial<PlannerSettings>) => {
    setState((prev) => {
      const nextSettings = { ...prev.settings, ...patch };
      if (cloudUidRef.current) {
        if (settingsDebounceRef.current) window.clearTimeout(settingsDebounceRef.current);
        settingsDebounceRef.current = window.setTimeout(() => {
          runCloudOp((uid) => syncSettingsDoc(uid, nextSettings));
        }, 1000);
      }
      return { ...prev, settings: nextSettings };
    });
  };

  // Task handlers
  const handleAddTask = (taskData: Omit<PlannerTask, 'id' | 'completed' | 'order'>) => {
    const sameDayCount = stateRef.current.tasks.filter((t) => t.date === taskData.date).length;
    const newTask: PlannerTask = {
      ...taskData,
      id: `task-${Date.now()}`,
      completed: false,
      order: sameDayCount,
    };
    setState((prev) => ({ ...prev, tasks: [...prev.tasks, newTask] }));
    runCloudOp((uid) => upsertTaskDoc(uid, newTask));
  };

  const handleToggleTask = (id: string) => {
    const existing = stateRef.current.tasks.find((t) => t.id === id);
    if (!existing) return;
    const updated = { ...existing, completed: !existing.completed };
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? updated : t)),
    }));
    runCloudOp((uid) => upsertTaskDoc(uid, updated));
  };

  const handleDeleteTask = (id: string) => {
    const target = stateRef.current.tasks.find((t) => t.id === id);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete task?',
      message: `Remove "${target.title}" from your schedule? You can undo right after.`,
      confirmLabel: 'Delete task',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          tasks: prev.tasks.filter((t) => t.id !== id),
        }));
        runCloudOp((uid) => deleteTaskDoc(uid, id));
        pushUndoToast(`Deleted "${target.title}"`, () => {
          setState((prev) => ({ ...prev, tasks: [...prev.tasks, target] }));
          runCloudOp((uid) => upsertTaskDoc(uid, target));
        });
      },
    });
  };

  const handleReorderTask = (id: string, direction: 'up' | 'down') => {
    const reordered = reorderTasks(stateRef.current.tasks, todayKey, id, direction);
    setState((prev) => ({ ...prev, tasks: reordered }));
    const changed = reordered.filter((t) => t.date === todayKey);
    changed.forEach((t) => runCloudOp((uid) => upsertTaskDoc(uid, t)));
  };

  const handleRescheduleTask = (taskId: string, newDateKey: string) => {
    const existing = stateRef.current.tasks.find((t) => t.id === taskId);
    if (!existing) return;
    const targetCount = stateRef.current.tasks.filter((t) => t.date === newDateKey).length;
    const updated: PlannerTask = { ...existing, date: newDateKey, order: targetCount };
    setState((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? updated : t)),
    }));
    runCloudOp((uid) => upsertTaskDoc(uid, updated));
  };

  const handleAddCustomTaskCategory = (cat: string) => {
    handleUpdateSettings({
      customTaskCategories: [...stateRef.current.settings.customTaskCategories, cat],
    });
  };

  // Daily Habit handlers
  const handleToggleHabitToday = (habitId: string) => {
    const existing = stateRef.current.habits.find((h) => h.id === habitId);
    if (!existing) return;
    const isDone = existing.completedDates.includes(todayKey);
    const updated: DailyHabit = {
      ...existing,
      completedDates: isDone
        ? existing.completedDates.filter((d) => d !== todayKey)
        : [...existing.completedDates, todayKey],
      freezeDates: isDone
        ? existing.freezeDates
        : existing.freezeDates.filter((d) => d !== todayKey),
    };
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? updated : h)),
    }));
    runCloudOp((uid) => upsertHabitDoc(uid, updated));
  };

  const handleToggleFreezeToday = (habitId: string) => {
    const existing = stateRef.current.habits.find((h) => h.id === habitId);
    if (!existing) return;
    const isFrozen = existing.freezeDates.includes(todayKey);
    const updated: DailyHabit = {
      ...existing,
      freezeDates: isFrozen
        ? existing.freezeDates.filter((d) => d !== todayKey)
        : [...existing.freezeDates, todayKey],
    };
    setState((prev) => ({
      ...prev,
      habits: prev.habits.map((h) => (h.id === habitId ? updated : h)),
    }));
    runCloudOp((uid) => upsertHabitDoc(uid, updated));
  };

  const handleAddHabit = (data: Omit<DailyHabit, 'id' | 'completedDates' | 'freezeDates'>) => {
    const newHabit: DailyHabit = {
      ...data,
      id: `habit-${Date.now()}`,
      completedDates: [],
      freezeDates: [],
    };
    setState((prev) => ({ ...prev, habits: [...prev.habits, newHabit] }));
    runCloudOp((uid) => upsertHabitDoc(uid, newHabit));
  };

  const handleDeleteHabit = (habitId: string) => {
    const target = stateRef.current.habits.find((h) => h.id === habitId);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete daily habit?',
      message: `Remove "${target.title}" and its streak history? You can undo right after.`,
      confirmLabel: 'Delete habit',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== habitId) }));
        runCloudOp((uid) => deleteHabitDoc(uid, habitId));
        pushUndoToast(`Deleted habit "${target.title}"`, () => {
          setState((prev) => ({ ...prev, habits: [...prev.habits, target] }));
          runCloudOp((uid) => upsertHabitDoc(uid, target));
        });
      },
    });
  };

  // Day Template handlers
  const handleApplyTemplate = (template: DayTemplate, dateKey: string) => {
    const existingCount = stateRef.current.tasks.filter((t) => t.date === dateKey).length;
    const created = buildTasksFromTemplate(template, dateKey, existingCount);
    setState((prev) => ({ ...prev, tasks: [...prev.tasks, ...created] }));
    created.forEach((task) => runCloudOp((uid) => upsertTaskDoc(uid, task)));
  };

  const handleSaveDayAsTemplate = (
    name: string,
    icon: string,
    color: string,
    dayTasks: PlannerTask[]
  ) => {
    const newTpl: DayTemplate = {
      id: `tpl-${Date.now()}`,
      name,
      icon,
      color,
      blocks: dayTasks.slice(0, 20).map((t) => ({
        title: t.title,
        icon: t.icon,
        startTime: t.startTime,
        endTime: t.endTime,
        durationMinutes: t.durationMinutes,
        category: t.category,
        alarmEnabled: t.alarmEnabled,
        notes: t.notes,
      })),
    };
    setState((prev) => ({ ...prev, templates: [newTpl, ...prev.templates] }));
    runCloudOp((uid) => upsertTemplateDoc(uid, newTpl));
  };

  const handleDeleteTemplate = (templateId: string) => {
    const target = stateRef.current.templates.find((t) => t.id === templateId);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete day template?',
      message: `Remove "${target.name}" (${target.blocks.length} blocks)? You can undo right after.`,
      confirmLabel: 'Delete template',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          templates: prev.templates.filter((t) => t.id !== templateId),
        }));
        runCloudOp((uid) => deleteTemplateDoc(uid, templateId));
        pushUndoToast(`Deleted template "${target.name}"`, () => {
          setState((prev) => ({ ...prev, templates: [target, ...prev.templates] }));
          runCloudOp((uid) => upsertTemplateDoc(uid, target));
        });
      },
    });
  };

  // Wallet handlers
  const handleAddTransaction = (tx: Omit<WalletTransaction, 'id'>) => {
    const newTx: WalletTransaction = { ...tx, id: `tx-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
    }));
    runCloudOp((uid) => upsertTransactionDoc(uid, newTx));
  };

  const handleDeleteTransaction = (id: string) => {
    const target = stateRef.current.transactions.find((tx) => tx.id === id);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete wallet entry?',
      message: `Remove "${target.description}" from your wallet history? You can undo right after.`,
      confirmLabel: 'Delete entry',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.filter((tx) => tx.id !== id),
        }));
        runCloudOp((uid) => deleteTransactionDoc(uid, id));
        pushUndoToast(`Deleted "${target.description}"`, () => {
          setState((prev) => ({ ...prev, transactions: [target, ...prev.transactions] }));
          runCloudOp((uid) => upsertTransactionDoc(uid, target));
        });
      },
    });
  };

  const handleAddRecurring = (rule: Omit<RecurringRule, 'id'>) => {
    const newRule: RecurringRule = { ...rule, id: `rec-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      recurringRules: [...prev.recurringRules, newRule],
    }));
    runCloudOp((uid) => upsertRecurringRuleDoc(uid, newRule));
  };

  const handleDeleteRecurring = (id: string) => {
    const target = stateRef.current.recurringRules.find((r) => r.id === id);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete recurring rule?',
      message: `Remove recurring entry "${target.title}"? You can undo right after.`,
      confirmLabel: 'Delete rule',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          recurringRules: prev.recurringRules.filter((r) => r.id !== id),
        }));
        runCloudOp((uid) => deleteRecurringRuleDoc(uid, id));
        pushUndoToast(`Deleted recurring "${target.title}"`, () => {
          setState((prev) => ({ ...prev, recurringRules: [...prev.recurringRules, target] }));
          runCloudOp((uid) => upsertRecurringRuleDoc(uid, target));
        });
      },
    });
  };

  // Dream Jar handlers + Wallet & Dream Vault bridge
  const handleAddDream = (dream: Omit<DreamItem, 'id'>) => {
    const newDream: DreamItem = { ...dream, id: `dream-${Date.now()}` };
    setState((prev) => ({
      ...prev,
      dreams: [newDream, ...prev.dreams],
    }));
    runCloudOp((uid) => upsertDreamDoc(uid, newDream));
  };

  const handleUpdateDream = (id: string, patch: Partial<DreamItem>) => {
    const existing = stateRef.current.dreams.find((d) => d.id === id);
    if (!existing) return;
    const updated = { ...existing, ...patch };
    setState((prev) => ({
      ...prev,
      dreams: prev.dreams.map((d) => (d.id === id ? updated : d)),
    }));
    runCloudOp((uid) => upsertDreamDoc(uid, updated));
  };

  const handleDeleteDream = (id: string) => {
    const target = stateRef.current.dreams.find((d) => d.id === id);
    if (!target) return;
    setConfirmDialog({
      title: 'Delete dream?',
      message: `Remove "${target.title}" from your Dream Jar? You can undo right after.`,
      confirmLabel: 'Delete dream',
      tone: 'danger',
      onConfirm: () => {
        setState((prev) => ({
          ...prev,
          dreams: prev.dreams.filter((d) => d.id !== id),
        }));
        runCloudOp((uid) => deleteDreamDoc(uid, id));
        pushUndoToast(`Deleted "${target.title}"`, () => {
          setState((prev) => ({ ...prev, dreams: [target, ...prev.dreams] }));
          runCloudOp((uid) => upsertDreamDoc(uid, target));
        });
      },
    });
  };

  const handleClearAllDreams = () => {
    const previousDreams = [...stateRef.current.dreams];
    if (previousDreams.length === 0) return;
    setState((prev) => ({ ...prev, dreams: [] }));
    previousDreams.forEach((d) => runCloudOp((uid) => deleteDreamDoc(uid, d.id)));
    pushUndoToast(`Cleared ${previousDreams.length} dreams`, () => {
      setState((prev) => ({ ...prev, dreams: previousDreams }));
      previousDreams.forEach((d) => runCloudOp((uid) => upsertDreamDoc(uid, d)));
    });
  };

  const handleStartFresh = () => {
    setConfirmDialog({
      title: 'Start completely fresh?',
      message:
        'This clears all tasks, habits, templates, wallet entries, dreams, focus logs, and reviews so your planner starts completely empty. Your display name and theme are preserved, and you can undo right after.',
      confirmLabel: 'Clear everything',
      tone: 'danger',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const empty = createEmptyPlannerState(snapshot.settings);
        setState(empty);
        runCloudOp((uid) => replaceUserCloudWorkspace(uid, empty));
        pushUndoToast(
          'Workspace cleared — starting fresh',
          () => {
            setState(snapshot);
            runCloudOp((uid) => replaceUserCloudWorkspace(uid, snapshot));
          },
          8000
        );
      },
    });
  };

  const handleLoadDemoData = () => {
    setConfirmDialog({
      title: 'Load demo sample data?',
      message:
        'This replaces your current data with sample tasks, habits, wallet entries, and dreams so you can explore features. You can undo right after.',
      confirmLabel: 'Load demo data',
      tone: 'accent',
      onConfirm: () => {
        const snapshot = stateRef.current;
        const demo = createInitialPlannerState();
        setState(demo);
        runCloudOp((uid) => replaceUserCloudWorkspace(uid, demo));
        pushUndoToast(
          'Demo sample data loaded',
          () => {
            setState(snapshot);
            runCloudOp((uid) => replaceUserCloudWorkspace(uid, snapshot));
          },
          8000
        );
      },
    });
  };

  const handleFundDream = (dreamId: string, amount: number) => {
    const dream = stateRef.current.dreams.find((d) => d.id === dreamId);
    if (!dream || !Number.isFinite(amount) || amount <= 0) return;
    handleAddTransaction({
      type: 'savings',
      amount,
      description: `Dream Vault: ${dream.title}`,
      category: dream.category === 'Travel' ? 'Travel Vault' : 'Goal Reserve',
      date: todayKey,
      linkedDreamId: dream.id,
    });
  };

  // Weekly Review handler
  const handleSaveWeeklyReview = (
    reviewData: Omit<WeeklyReviewRecord, 'id'>,
    newIntention: string
  ) => {
    const record: WeeklyReviewRecord = {
      ...reviewData,
      id: `rev-${Date.now()}`,
    };
    setState((prev) => ({
      ...prev,
      weeklyReviews: [record, ...prev.weeklyReviews],
      settings: { ...prev.settings, weeklyIntention: newIntention },
    }));
    runCloudOp((uid) => createWeeklyReviewDoc(uid, record));
    if (cloudUidRef.current) {
      const nextSettings = { ...stateRef.current.settings, weeklyIntention: newIntention };
      runCloudOp((uid) => syncSettingsDoc(uid, nextSettings));
    }
  };

  // Focus handlers
  const handleChangeFocusMode = (mode: FocusMode) => {
    setFocusMode(mode);
    const defaultMins = mode === 'focus' ? 25 : mode === 'short-break' ? 5 : 15;
    setFocusTotalSec(defaultMins * 60);
    setFocusRemainingSec(defaultMins * 60);
  };

  const handleSelectFocusMinutes = (mins: number) => {
    setFocusTotalSec(mins * 60);
    setFocusRemainingSec(mins * 60);
  };

  const handleStartFocus = () => {
    setFocusHasSession(true);
    setFocusRunning(true);
  };

  const handleStopFocus = () => {
    const elapsed = Math.max(0, focusTotalSec - focusRemainingSec);
    if (elapsed >= 5) {
      const label =
        focusSessionName.trim() ||
        `${Math.round(focusTotalSec / 60)} min ${focusMode === 'focus' ? 'Focus' : 'Break'}`;
      const newRecord: FocusSessionRecord = {
        id: `fh-${Date.now()}`,
        label,
        mode: focusMode,
        durationMinutes: Math.round(focusTotalSec / 60),
        elapsedSeconds: elapsed,
        completedAt: toDateKey(new Date()),
      };
      setState((prev) => ({
        ...prev,
        focusHistory: [newRecord, ...prev.focusHistory],
      }));
      runCloudOp((uid) => createFocusSessionDoc(uid, newRecord));
    }
    setFocusRunning(false);
    setFocusHasSession(false);
    setFocusRemainingSec(focusTotalSec);
  };

  const handleAddFocusSeconds = (delta: number) => {
    setFocusTotalSec((prev) => prev + delta);
    setFocusRemainingSec((prev) => prev + delta);
  };

  const handleRestartFocus = () => {
    setFocusRemainingSec(focusTotalSec);
    setFocusRunning(true);
  };

  const handleNewFocusSession = () => {
    setFocusRunning(false);
    setFocusHasSession(false);
    setFocusRemainingSec(focusTotalSec);
  };

  const openTaskModal = (dateKey = todayKey) => {
    setTaskModalDate(dateKey);
    setTaskModalOpen(true);
  };

  const coreNavItems: { id: CoreTab; label: string }[] = [
    { id: 'today', label: 'Today' },
    { id: 'calendar', label: 'Calendar' },
    { id: 'stats', label: 'Stats' },
    { id: 'me', label: 'Me' },
  ];

  const activeDreamCount = state.dreams.filter((d) => !d.done).length;
  const shellReceded = activeSpace !== null && !isSpaceClosing;

  const templatesTargetTasks = useMemo(() => {
    if (!templatesModalDate) return [];
    return state.tasks
      .filter((t) => t.date === templatesModalDate)
      .sort((a, b) => a.order - b.order || a.startTime.localeCompare(b.startTime));
  }, [state.tasks, templatesModalDate]);

  return (
    <div className="min-h-screen lumen-canvas text-[#18181A] dark:text-[#F5F3EE] overflow-x-clip">
      {/* BASE CORE PLANNER SHELL */}
      <div
        className={`shell-base min-h-screen flex flex-col ${shellReceded ? 'shell-receded' : ''}`}
        aria-hidden={shellReceded}
      >
        {/* Minimal Upper Taskbar: Brand | 4 Core Links (desktop) | Focus, Theme, Spaces Menu */}
        <header className="sticky top-0 z-40 lumen-topbar border-b-2 border-[#18181A]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4 sm:gap-8">
            <button
              type="button"
              onClick={() => switchCoreTab('today')}
              className="flex items-center gap-2.5 whitespace-nowrap shrink-0 text-[#18181A]"
            >
              <span className="w-8 h-8 rounded-[4px] bg-[#FAF7F0] border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A] flex items-center justify-center font-display font-extrabold text-base">
                L
              </span>
              <span className="text-lg font-display font-extrabold tracking-tight">LUMEN</span>
            </button>

            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-7 text-sm font-display font-bold text-[#18181A]"
            >
              {coreNavItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => switchCoreTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`py-1 whitespace-nowrap shrink-0 transition-opacity border-b-2 ${
                      isActive
                        ? 'border-[#18181A] opacity-100'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            {/* Minimal Right Controls: Focus Timer, Theme, Spaces Menu */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => openSpace('focus')}
                aria-label="Open Focus timer"
                className={`neo-btn h-10 rounded-[4px] bg-[#80EFE6] text-[#18181A] flex items-center justify-center gap-1.5 ${
                  focusRunning ? 'px-2.5' : 'w-10'
                }`}
              >
                <Clock className="w-4 h-4 shrink-0" />
                {focusRunning && (
                  <span className="text-xs font-mono font-extrabold tabular-nums">
                    {formatTimerClock(focusRemainingSec)}
                  </span>
                )}
              </button>

              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() =>
                  handleUpdateSettings({
                    theme: state.settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label={
                  state.settings.theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
                }
                className="neo-btn w-10 h-10 rounded-[4px] bg-[#FFF7D6] text-[#18181A] flex items-center justify-center"
              >
                {state.settings.theme === 'dark' ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Moon className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => setSpacesMenuOpen((open) => !open)}
                aria-label="Open spaces menu"
                aria-expanded={spacesMenuOpen}
                className="neo-btn w-10 h-10 rounded-[4px] bg-[#FCE166] text-[#18181A] flex items-center justify-center"
              >
                <Menu className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Core Tab View with Directional Cross-Slide */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-24 lg:pb-12">
          <div
            key={activeTab}
            className={tabDirection === 'right' ? 'animate-tab-right' : 'animate-tab-left'}
          >
            {activeTab === 'today' && (
              <TodayView
                todayKey={todayKey}
                tasks={state.tasks}
                habits={state.habits}
                settings={state.settings}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                onReorderTask={handleReorderTask}
                onRescheduleTaskToTomorrow={(id) =>
                  handleRescheduleTask(id, offsetDateKeyFrom(todayKey, 1))
                }
                onUndoReschedule={(id, originalDate) => handleRescheduleTask(id, originalDate)}
                onToggleHabitToday={handleToggleHabitToday}
                onToggleFreezeToday={handleToggleFreezeToday}
                onAddHabit={handleAddHabit}
                onDeleteHabit={handleDeleteHabit}
                onOpenAddTask={() => openTaskModal(todayKey)}
                onOpenTemplates={() => setTemplatesModalDate(todayKey)}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                todayKey={todayKey}
                tasks={state.tasks}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                onAddTaskForDate={(dateKey) => openTaskModal(dateKey)}
                onOpenTemplatesForDate={(dateKey) => setTemplatesModalDate(dateKey)}
              />
            )}

            {activeTab === 'stats' && (
              <StatsView
                todayKey={todayKey}
                tasks={state.tasks}
                habits={state.habits}
                settings={state.settings}
                onOpenWeeklyReview={() => openSpace('review')}
              />
            )}

            {activeTab === 'me' && (
              <MeView
                state={state}
                todayKey={todayKey}
                timerRunning={focusRunning}
                timerRemainingSec={focusRemainingSec}
                cloudUser={cloudUser}
                cloudStatus={cloudStatus}
                cloudError={cloudError}
                onSignInGoogle={handleSignInGoogle}
                onSignOutGoogle={handleSignOutGoogle}
                onUpdateSettings={handleUpdateSettings}
                onStartFresh={handleStartFresh}
                onLoadDemoData={handleLoadDemoData}
                onOpenSpace={openSpace}
              />
            )}
          </div>
        </main>

        {/* Crisp Full-Width Bottom Navigation Bar (Video Match — Mobile & Compact Tablet) */}
        <nav
          aria-label="Mobile bottom navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 border-t-2 border-[#18181A] dark:border-[#2C2C34] bg-[#FAF7F0] dark:bg-[#141418] px-2 py-1.5"
        >
          <div className="grid grid-cols-5 items-center gap-1 max-w-md mx-auto">
            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => switchCoreTab('today')}
              aria-current={activeTab === 'today' ? 'page' : undefined}
              className={`tactile-tab min-h-[46px] rounded-[4px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-display font-bold ${
                activeTab === 'today'
                  ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'text-[#18181A]/75 dark:text-[#FAF7F0]/75'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Today</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => switchCoreTab('calendar')}
              aria-current={activeTab === 'calendar' ? 'page' : undefined}
              className={`tactile-tab min-h-[46px] rounded-[4px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-display font-bold ${
                activeTab === 'calendar'
                  ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'text-[#18181A]/75 dark:text-[#FAF7F0]/75'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Calendar</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => openTaskModal(todayKey)}
              aria-label="Add new task"
              className="neo-btn lumen-accent-bg mx-auto w-11 h-11 rounded-[4px] flex items-center justify-center"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => switchCoreTab('stats')}
              aria-current={activeTab === 'stats' ? 'page' : undefined}
              className={`tactile-tab min-h-[46px] rounded-[4px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-display font-bold ${
                activeTab === 'stats'
                  ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'text-[#18181A]/75 dark:text-[#FAF7F0]/75'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Stats</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => switchCoreTab('me')}
              aria-current={activeTab === 'me' ? 'page' : undefined}
              className={`tactile-tab min-h-[46px] rounded-[4px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-display font-bold ${
                activeTab === 'me'
                  ? 'lumen-accent-bg border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                  : 'text-[#18181A]/75 dark:text-[#FAF7F0]/75'
              }`}
            >
              <User className="w-4 h-4" />
              <span>Me</span>
            </button>
          </div>
        </nav>
      </div>

      {/* SPACES MENU LAUNCHER SHEET */}
      <SpacesMenu
        isOpen={spacesMenuOpen}
        walletBalance={walletTotals.balance}
        currency={state.settings.currency}
        budgetUsedPercent={walletTotals.budgetUsedPercent}
        activeDreamCount={activeDreamCount}
        totalDreamCount={state.dreams.length}
        timerRunning={focusRunning}
        timerRemainingSec={focusRemainingSec}
        focusSessionCount={state.focusHistory.length}
        weeklyReviewCount={state.weeklyReviews.length}
        cloudEmail={cloudUser?.email}
        onClose={() => setSpacesMenuOpen(false)}
        onOpenSpace={openSpace}
      />

      {/* FULL-SCREEN HORIZONTAL SLIDE-PUSH SATELLITE WORKSPACES */}
      {activeSpace && (
        <div
          className={`fixed inset-0 z-50 lumen-canvas flex flex-col overflow-hidden ${
            isSpaceClosing ? 'animate-space-out' : 'animate-space-in'
          }`}
        >
          {activeSpace === 'wallet' && (
            <WalletView
              transactions={state.transactions}
              recurringRules={state.recurringRules}
              dreams={state.dreams}
              settings={state.settings}
              onAddTransaction={handleAddTransaction}
              onDeleteTransaction={handleDeleteTransaction}
              onAddRecurring={handleAddRecurring}
              onDeleteRecurring={handleDeleteRecurring}
              onUpdateSettings={handleUpdateSettings}
              onClose={closeSpace}
            />
          )}

          {activeSpace === 'dreams' && (
            <DreamsView
              dreams={state.dreams}
              transactions={state.transactions}
              currency={state.settings.currency}
              userName={state.settings.userName}
              onAddDream={handleAddDream}
              onUpdateDream={handleUpdateDream}
              onDeleteDream={handleDeleteDream}
              onClearAllDreams={handleClearAllDreams}
              onFundDream={handleFundDream}
              onOpenPostcard={setPostcardPayload}
              onClose={closeSpace}
            />
          )}

          {activeSpace === 'focus' && (
            <FocusView
              mode={focusMode}
              sessionName={focusSessionName}
              totalSeconds={focusTotalSec}
              remainingSeconds={focusRemainingSec}
              isRunning={focusRunning}
              hasActiveSession={focusHasSession}
              history={state.focusHistory}
              onChangeMode={handleChangeFocusMode}
              onChangeSessionName={setFocusSessionName}
              onSelectMinutes={handleSelectFocusMinutes}
              onStart={handleStartFocus}
              onPauseResume={() => setFocusRunning((r) => !r)}
              onStop={handleStopFocus}
              onAddSeconds={handleAddFocusSeconds}
              onRestart={handleRestartFocus}
              onNewSession={handleNewFocusSession}
              onClose={closeSpace}
            />
          )}

          {activeSpace === 'review' && (
            <WeeklyReviewView
              state={state}
              todayKey={todayKey}
              onRescheduleTask={handleRescheduleTask}
              onDeleteTask={handleDeleteTask}
              onFundDream={handleFundDream}
              onUpdateDreamNextStep={(dreamId, nextStep) =>
                handleUpdateDream(dreamId, { nextStep })
              }
              onSaveWeeklyReview={handleSaveWeeklyReview}
              onOpenPostcard={setPostcardPayload}
              onClose={closeSpace}
            />
          )}
        </div>
      )}

      {/* Global New Task Modal (with Live Conflict Detection) */}
      <TaskModal
        isOpen={taskModalOpen}
        defaultDate={taskModalDate}
        existingTasks={state.tasks}
        customCategories={state.settings.customTaskCategories}
        onAddCustomCategory={handleAddCustomTaskCategory}
        onClose={() => setTaskModalOpen(false)}
        onSave={handleAddTask}
      />

      {/* Global Day Templates Modal */}
      <TemplatesModal
        isOpen={templatesModalDate !== null}
        targetDateKey={templatesModalDate ?? todayKey}
        targetDayTasks={templatesTargetTasks}
        templates={state.templates}
        onApplyTemplate={handleApplyTemplate}
        onSaveDayAsTemplate={handleSaveDayAsTemplate}
        onDeleteTemplate={handleDeleteTemplate}
        onClose={() => setTemplatesModalDate(null)}
      />

      {/* Global Shareable PNG Postcard Modal */}
      <PostcardModal
        payload={postcardPayload}
        defaultTheme={state.settings.theme}
        onClose={() => setPostcardPayload(null)}
      />

      {/* Global Confirmation Dialog for All Destructive Actions */}
      <ConfirmDialog dialog={confirmDialog} onClose={() => setConfirmDialog(null)} />

      {/* Global Undo Toast for All Deletes & Resets */}
      {undoToast && (
        <div
          role="status"
          data-testid="global-undo-toast"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-[75] neo-card-sm rounded-[4px] bg-[#18181A] dark:bg-[#FCE166] text-[#FAF7F0] dark:text-[#18181A] px-4 py-2.5 flex items-center gap-3 text-xs font-display font-bold animate-sheet-pop max-w-[92vw]"
        >
          <span className="truncate max-w-[200px] sm:max-w-xs">{undoToast.message}</span>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => {
              const fn = undoToast.onUndo;
              dismissUndoToast();
              fn();
            }}
            data-testid="global-undo-btn"
            className="rounded-[4px] border-2 border-[#FAF7F0] dark:border-[#18181A] bg-[#FCE166] dark:bg-white text-[#18181A] px-2.5 py-1 text-[11px] font-mono font-extrabold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            Undo
          </button>
          <button
            type="button"
            onClick={dismissUndoToast}
            aria-label="Dismiss undo notification"
            className="w-6 h-6 rounded-[4px] hover:bg-white/15 dark:hover:bg-black/10 flex items-center justify-center shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Offline Connectivity Banner */}
      <OfflineIndicator />
    </div>
  );
}

export default App;
