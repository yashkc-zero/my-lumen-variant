import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  Check,
  PiggyBank,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { PlannerState, WeeklyReviewRecord } from '../types';
import {
  computeDreamVaultProgress,
  computeWeeklyReviewSummary,
  formatCurrency,
  formatDurationFull,
  offsetDateKeyFrom,
} from '../utils/plannerLogic';
import { useCountUp } from '../hooks/useCountUp';
import { spawnTapRipple } from '../utils/tapRipple';
import type { PostcardPayload } from '../utils/postcardCanvas';
import { LumenIcon } from './LumenIcon';

interface WeeklyReviewViewProps {
  state: PlannerState;
  todayKey: string;
  onRescheduleTask: (taskId: string, newDateKey: string) => void;
  onDeleteTask: (taskId: string) => void;
  onFundDream: (dreamId: string, amount: number) => void;
  onUpdateDreamNextStep: (dreamId: string, nextStep: string) => void;
  onSaveWeeklyReview: (review: Omit<WeeklyReviewRecord, 'id'>, newIntention: string) => void;
  onOpenPostcard: (payload: PostcardPayload) => void;
  onClose: () => void;
}

const STEPS = [
  { id: 0, label: '1. Numbers' },
  { id: 1, label: '2. Sweep' },
  { id: 2, label: '3. Dreams' },
  { id: 3, label: '4. Reset' },
] as const;

export const WeeklyReviewView: React.FC<WeeklyReviewViewProps> = ({
  state,
  todayKey,
  onRescheduleTask,
  onDeleteTask,
  onFundDream,
  onUpdateDreamNextStep,
  onSaveWeeklyReview,
  onOpenPostcard,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  const [intentionDraft, setIntentionDraft] = useState(state.settings.weeklyIntention || '');
  const [customFund, setCustomFund] = useState('');
  const [stepDraft, setStepDraft] = useState('');
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const summary = useMemo(() => computeWeeklyReviewSummary(state, new Date()), [state]);
  const vaultSummary = useMemo(
    () => computeDreamVaultProgress(state.dreams, state.transactions),
    [state.dreams, state.transactions]
  );

  const animCompleted = useCountUp(summary.tasksCompleted, { durationMs: 420, triggerKey: step });
  const animFocus = useCountUp(summary.focusMinutes, { durationMs: 440, triggerKey: step });
  const animHabits = useCountUp(summary.habitsHitPercent, { durationMs: 400, triggerKey: step });
  const animSaved = useCountUp(summary.dreamSaved, { durationMs: 460, triggerKey: step });

  const tomorrowKey = offsetDateKeyFrom(todayKey, 1);
  const nextWeekKey = offsetDateKeyFrom(todayKey, 7);

  const spotlight = summary.spotlightDream;
  const spotlightVault = spotlight ? vaultSummary.byDreamId[spotlight.id] : null;

  const flashToast = (msg: string) => {
    setSavedToast(msg);
    window.setTimeout(() => setSavedToast(null), 2400);
  };

  const handleQuickFund = (amount: number) => {
    if (!spotlight || amount <= 0) return;
    onFundDream(spotlight.id, amount);
    setCustomFund('');
    flashToast(`+${formatCurrency(amount, state.settings.currency, 0)} added to ${spotlight.title}!`);
  };

  const handleSaveSnapshot = () => {
    onSaveWeeklyReview(
      {
        weekStartKey: summary.weekStartKey,
        weekEndKey: summary.weekEndKey,
        intention: intentionDraft.trim(),
        tasksCompleted: summary.tasksCompleted,
        tasksTotal: summary.tasksTotal,
        focusMinutes: summary.focusMinutes,
        habitsHitPercent: summary.habitsHitPercent,
        moneySpent: summary.moneySpent,
        dreamSaved: summary.dreamSaved,
        createdAt: todayKey,
      },
      intentionDraft.trim()
    );
    flashToast('Weekly review saved & intention updated!');
  };

  const handleShareWeekly = () => {
    onOpenPostcard({
      kind: 'weekly',
      weekStartKey: summary.weekStartKey,
      weekEndKey: summary.weekEndKey,
      tasksCompleted: summary.tasksCompleted,
      tasksTotal: summary.tasksTotal,
      focusMinutes: summary.focusMinutes,
      habitsHitPercent: summary.habitsHitPercent,
      dreamSaved: summary.dreamSaved,
      intention: intentionDraft.trim() || state.settings.weeklyIntention,
      currency: state.settings.currency,
      userName: state.settings.userName,
    });
  };

  return (
    <div className="h-full flex flex-col relative overflow-hidden">
      {savedToast && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 neo-card-sm rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2 text-xs sm:text-sm font-display font-extrabold whitespace-nowrap animate-sheet-pop"
        >
          ✓ {savedToast}
        </div>
      )}

      {/* Header */}
      <header className="shrink-0 border-b-2 border-[#18181A] bg-[#B4A4FF] dark:bg-[#26203F] text-[#18181A] dark:text-[#FAF7F0]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={onClose}
                aria-label="Back to planner"
                className="neo-btn w-10 h-10 rounded-[4px] bg-[#FAF7F0] dark:bg-[#1E1E24] text-[#18181A] dark:text-[#FAF7F0] flex items-center justify-center shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-mono tracking-[0.16em] font-bold opacity-80">
                  WEEKLY RESET · {summary.weekStartKey} → {summary.weekEndKey}
                </p>
                <h1 className="text-xl sm:text-2xl font-display font-extrabold truncate">
                  Sunday Reset Ritual
                </h1>
              </div>
            </div>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={handleShareWeekly}
              className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-3 py-2 text-xs font-display font-extrabold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Share Card</span>
            </button>
          </div>

          {/* 4 Step Tabs */}
          <div className="grid grid-cols-4 gap-1.5">
            {STEPS.map((s) => (
              <button
                key={s.id}
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => setStep(s.id)}
                className={`rounded-[4px] border-2 border-[#18181A] py-2 px-1 text-[11px] font-mono font-bold transition-colors ${
                  step === s.id
                    ? 'bg-[#FCE166] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                    : 'bg-[#FAF7F0]/90 dark:bg-[#1B1B22] text-[#18181A] dark:text-[#FAF7F0]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Scrollable Step Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 pb-16 space-y-6">
          {/* STEP 1: WEEK IN NUMBERS */}
          {step === 0 && (
            <div className="space-y-5 animate-tab-right">
              <div>
                <h2 className="text-xl font-display font-extrabold">Your last 7 days, at a glance</h2>
                <p className="text-sm opacity-75">
                  Every task checked, deep focus session, daily habit, and dream deposit combined.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="neo-card rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-4 text-[#18181A] dark:text-[#EFFCE0]">
                  <p className="text-[10px] font-mono font-bold opacity-80">TASKS DONE</p>
                  <p className="mt-1.5 text-3xl font-mono font-extrabold tabular-nums">
                    {Math.round(animCompleted)}/{summary.tasksTotal}
                  </p>
                  <p className="mt-1 text-xs font-mono opacity-80">{summary.completionRate}% rate</p>
                </div>

                <div className="neo-card rounded-[4px] bg-[#80EFE6] dark:bg-[#193335] p-4 text-[#18181A] dark:text-[#E6FFFD]">
                  <p className="text-[10px] font-mono font-bold opacity-80">DEEP FOCUS</p>
                  <p className="mt-1.5 text-3xl font-mono font-extrabold tabular-nums">
                    {formatDurationFull(animFocus)}
                  </p>
                  <p className="mt-1 text-xs font-mono opacity-80">logged sessions</p>
                </div>

                <div className="neo-card rounded-[4px] bg-[#DFD8FF] dark:bg-[#27223B] p-4 text-[#18181A] dark:text-[#F1EEFF]">
                  <p className="text-[10px] font-mono font-bold opacity-80">HABITS HIT</p>
                  <p className="mt-1.5 text-3xl font-mono font-extrabold tabular-nums">
                    {Math.round(animHabits)}%
                  </p>
                  <p className="mt-1 text-xs font-mono opacity-80">
                    {summary.habitsHitCount}/{summary.habitsPossibleCount} checks
                  </p>
                </div>

                <div className="neo-card rounded-[4px] bg-[#FF94C2] dark:bg-[#3A1E2D] p-4 text-[#18181A] dark:text-[#FFEBF4]">
                  <p className="text-[10px] font-mono font-bold opacity-80">DREAM VAULTS</p>
                  <p className="mt-1.5 text-2xl sm:text-3xl font-mono font-extrabold tabular-nums truncate">
                    {formatCurrency(animSaved, state.settings.currency, 0)}
                  </p>
                  <p className="mt-1 text-xs font-mono opacity-80">
                    Spent {formatCurrency(summary.moneySpent, state.settings.currency, 0)}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setStep(1)}
                  className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-5 py-3 text-sm font-display font-extrabold flex items-center gap-2"
                >
                  Sweep unfinished tasks
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: SWEEP UNFINISHED TASKS */}
          {step === 1 && (
            <div className="space-y-4 animate-tab-right">
              <div>
                <h2 className="text-xl font-display font-extrabold">Sweep unfinished tasks</h2>
                <p className="text-sm opacity-75">
                  Push open tasks to tomorrow or next week, or drop what no longer matters.
                </p>
              </div>

              {summary.unfinishedTasks.length === 0 ? (
                <div className="neo-card rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-8 text-center text-[#18181A] dark:text-[#EFFCE0]">
                  <Check className="w-10 h-10 mx-auto stroke-[3]" />
                  <h3 className="mt-2 text-lg font-display font-extrabold">All clear!</h3>
                  <p className="mt-1 text-sm opacity-80">
                    Zero loose tasks left behind from this week.
                  </p>
                </div>
              ) : (
                <ul className="space-y-2.5" data-testid="review-sweep-list">
                  {summary.unfinishedTasks.map((task) => (
                    <li
                      key={task.id}
                      className="neo-card-sm rounded-[4px] bg-white dark:bg-[#1E1E24] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-display font-bold flex items-center gap-2 min-w-0">
                          <LumenIcon name={task.icon} className="w-4 h-4 shrink-0 opacity-80" />
                          <span className="truncate">{task.title}</span>
                        </p>
                        <p className="text-xs font-mono opacity-65">
                          {task.date} · {task.startTime} · {task.category}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => {
                            onRescheduleTask(task.id, tomorrowKey);
                            flashToast(`Moved "${task.title}" to tomorrow`);
                          }}
                          className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-2.5 py-1.5 text-xs font-mono font-bold flex items-center gap-1"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          → Tomorrow
                        </button>
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => {
                            onRescheduleTask(task.id, nextWeekKey);
                            flashToast(`Moved "${task.title}" to next week`);
                          }}
                          className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-2.5 py-1.5 text-xs font-mono font-bold"
                        >
                          → Next wk
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task.id)}
                          aria-label={`Drop task "${task.title}"`}
                          className="neo-btn rounded-[4px] bg-[#FF94C2] text-[#18181A] px-2.5 py-1.5 text-xs font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Drop
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(0)}
                  className="neo-btn rounded-[4px] bg-white dark:bg-[#25252E] px-4 py-2.5 text-xs font-bold"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setStep(2)}
                  className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-5 py-2.5 text-sm font-display font-extrabold flex items-center gap-2"
                >
                  Dream check-in
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: DREAM CHECK-IN */}
          {step === 2 && (
            <div className="space-y-4 animate-tab-right">
              <div>
                <h2 className="text-xl font-display font-extrabold">Dream Vault check-in</h2>
                <p className="text-sm opacity-75">
                  Fund your top dream or lock in one concrete next step for the week ahead.
                </p>
              </div>

              {spotlight && spotlightVault ? (
                <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] overflow-hidden">
                  <div
                    className="p-4 border-b-2 border-[#18181A] flex items-center justify-between gap-2 text-[#18181A]"
                    style={{ backgroundColor: spotlight.cardColor }}
                  >
                    <span className="rounded-[4px] bg-white border-2 border-[#18181A] px-2.5 py-0.5 text-xs font-bold">
                      {spotlight.category}
                    </span>
                    <span className="text-xs font-mono font-extrabold">
                      {spotlight.location ?? 'TOP PRIORITY DREAM'}
                    </span>
                  </div>

                  <div className="p-5 space-y-4">
                    <div>
                      <h3 className="text-xl font-display font-extrabold">{spotlight.title}</h3>
                      {spotlight.description && (
                        <p className="mt-1 text-sm opacity-75">{spotlight.description}</p>
                      )}
                    </div>

                    {/* Savings Vault Bar */}
                    <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-[#FAF7F0] dark:bg-[#151519] p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-mono font-bold">
                        <span className="flex items-center gap-1.5">
                          <PiggyBank className="w-4 h-4" />
                          SAVINGS VAULT
                        </span>
                        <span className="tabular-nums">
                          {formatCurrency(spotlightVault.savedAmount, state.settings.currency, 0)} /{' '}
                          {formatCurrency(spotlight.targetCost, state.settings.currency, 0)} ·{' '}
                          {spotlightVault.percent}%
                        </span>
                      </div>
                      <div className="h-3 rounded-[2px] border-2 border-[#18181A] bg-white dark:bg-[#111115] overflow-hidden">
                        <div
                          className="h-full bg-[#B9F27C] transition-all duration-300"
                          style={{ width: `${Math.max(spotlightVault.percent, 2)}%` }}
                        />
                      </div>

                      <div className="pt-1 flex flex-wrap items-center gap-2">
                        {[500, 1000, 2500].map((amt) => (
                          <button
                            key={amt}
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => handleQuickFund(amt)}
                            className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-mono font-extrabold"
                          >
                            +{formatCurrency(amt, state.settings.currency, 0)}
                          </button>
                        ))}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            value={customFund}
                            onChange={(e) => setCustomFund(e.target.value)}
                            placeholder="Custom"
                            aria-label="Custom dream deposit"
                            className="neo-input w-24 rounded-[4px] bg-white dark:bg-[#1E1E24] px-2.5 py-1.5 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => {
                              const n = Number(customFund);
                              if (Number.isFinite(n) && n > 0) handleQuickFund(n);
                            }}
                            className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-2.5 py-1.5 text-xs font-bold"
                          >
                            Fund
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Next step */}
                    <div>
                      <label htmlFor="review-dream-step" className="block text-xs font-mono font-bold opacity-70 mb-1.5">
                        ONE SMALL NEXT STEP THIS WEEK
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="review-dream-step"
                          type="text"
                          value={stepDraft || spotlight.nextStep || ''}
                          onChange={(e) => setStepDraft(e.target.value)}
                          placeholder="e.g. Compare flight dates, book trial class..."
                          className="neo-input flex-1 rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-3 py-2 text-sm"
                        />
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => {
                            const val = (stepDraft || spotlight.nextStep || '').trim();
                            onUpdateDreamNextStep(spotlight.id, val);
                            flashToast('Next step updated!');
                          }}
                          className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2 text-xs font-display font-bold"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-8 text-center">
                  <Sparkles className="w-8 h-8 mx-auto text-[#FCE166]" />
                  <p className="mt-2 text-sm font-bold">All dreams achieved! Add a new one in Dream Jar.</p>
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="neo-btn rounded-[4px] bg-white dark:bg-[#25252E] px-4 py-2.5 text-xs font-bold"
                >
                  ← Back
                </button>
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setStep(3)}
                  className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-5 py-2.5 text-sm font-display font-extrabold flex items-center gap-2"
                >
                  Set next week&apos;s intention
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: SET INTENTION & PAST REVIEWS */}
          {step === 3 && (
            <div className="space-y-6 animate-tab-right">
              <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-4">
                <div>
                  <p className="text-[11px] font-mono tracking-[0.14em] font-bold opacity-65">
                    STEP 4 · LOCK IN YOUR FOCUS
                  </p>
                  <h2 className="mt-1 text-xl font-display font-extrabold">
                    What&apos;s your intention for next week?
                  </h2>
                  <p className="text-xs opacity-70">
                    Shown gently on your Today screen and printed onto your Weekly Reset postcard.
                  </p>
                </div>

                <textarea
                  rows={3}
                  maxLength={140}
                  value={intentionDraft}
                  onChange={(e) => setIntentionDraft(e.target.value)}
                  placeholder="e.g. Ship v2 cleanly, protect mornings before 11am, and move every day."
                  aria-label="Next week's intention"
                  className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] p-3.5 text-sm font-medium resize-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="neo-btn rounded-[4px] bg-white dark:bg-[#25252E] px-4 py-2.5 text-xs font-bold"
                  >
                    ← Back
                  </button>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={handleShareWeekly}
                      className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold flex items-center gap-1.5"
                    >
                      <Share2 className="w-4 h-4" />
                      Share Weekly Postcard
                    </button>
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={handleSaveSnapshot}
                      className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-5 py-2.5 text-xs font-display font-extrabold flex items-center gap-1.5"
                    >
                      <Check className="w-4 h-4 stroke-[3]" />
                      Save Weekly Review
                    </button>
                  </div>
                </div>
              </div>

              {/* Past Reviews Archive */}
              {state.weeklyReviews.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
                    PAST WEEKLY REVIEWS ({state.weeklyReviews.length})
                  </h3>
                  <div className="space-y-2.5">
                    {state.weeklyReviews.slice(0, 6).map((rev) => (
                      <article
                        key={rev.id}
                        className="neo-card-sm rounded-[4px] bg-white dark:bg-[#1E1E24] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono opacity-75">
                          <span className="font-bold">
                            {rev.weekStartKey} → {rev.weekEndKey}
                          </span>
                          <span className="tabular-nums">
                            {rev.tasksCompleted}/{rev.tasksTotal} tasks · {rev.habitsHitPercent}% habits ·{' '}
                            {formatDurationFull(rev.focusMinutes)} focus
                          </span>
                        </div>
                        {rev.intention && (
                          <p className="text-sm font-display font-bold">“{rev.intention}”</p>
                        )}
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
