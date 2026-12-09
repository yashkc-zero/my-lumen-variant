import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildHabitHeatmap,
  buildMonthGrid,
  buildTasksFromTemplate,
  buildWeekGrid,
  calculateDayCyclePercent,
  computeCategoryStats,
  computeDailyPlannerStreak,
  computeDreamStats,
  computeDreamVaultProgress,
  computeDurationBetween,
  computeFocusInsights,
  computeFocusPulse,
  computeHabitStreak,
  computeTodaySummary,
  computeWalletTotals,
  computeWeeklyReviewSummary,
  computeYearlySpending,
  filterDreams,
  findTaskTimeConflicts,
  formatCurrency,
  formatDuration,
  formatTimerClock,
  offsetDateKeyFrom,
  projectLatLngToSvg,
  reorderTasks,
} from './plannerLogic';
import { createEmptyPlannerState, createInitialPlannerState } from '../data/seedData';
import type {
  DailyHabit,
  DayTemplate,
  DreamItem,
  FocusSessionRecord,
  PlannerTask,
  WalletTransaction,
} from '../types';

test('calculateDayCyclePercent clamps before start, mid-day, and after end', () => {
  assert.equal(calculateDayCyclePercent(new Date(2026, 11, 9, 6, 0), 8, 20), 0);
  assert.equal(calculateDayCyclePercent(new Date(2026, 11, 9, 14, 0), 8, 20), 50);
  assert.equal(calculateDayCyclePercent(new Date(2026, 11, 9, 22, 30), 8, 20), 100);
});

test('computeDurationBetween and computeTodaySummary compute schedule metrics', () => {
  assert.equal(computeDurationBetween('09:00', '10:30'), 90);
  const tasks: PlannerTask[] = [
    {
      id: '1',
      title: 'Morning planning',
      icon: 'sun',
      date: '2026-12-09',
      startTime: '09:00',
      endTime: '09:30',
      durationMinutes: 30,
      category: 'Personal',
      repeat: 'Daily',
      alarmEnabled: false,
      completed: true,
      order: 0,
    },
    {
      id: '2',
      title: 'Deep build sprint',
      icon: 'laptop',
      date: '2026-12-09',
      startTime: '10:30',
      endTime: '12:00',
      durationMinutes: 90,
      category: 'Code',
      repeat: 'None',
      alarmEnabled: true,
      completed: false,
      order: 1,
    },
  ];

  const summary = computeTodaySummary(tasks, '2026-12-09', 8, 20);
  assert.equal(summary.totalCount, 2);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.plannedMinutes, 120);
  assert.equal(summary.completedMinutes, 30);
  assert.equal(summary.freeMinutes, 600);
  assert.equal(summary.completionPercent, 50);
  assert.equal(summary.focusCompletionPercent, 25);
  assert.equal(summary.upNextTask?.id, '2');
});

test('reorderTasks swaps task order cleanly within the same day', () => {
  const base = { icon: 'star', endTime: '10:00', durationMinutes: 30, category: 'Code', repeat: 'None' as const, alarmEnabled: false, completed: false };
  const tasks: PlannerTask[] = [
    { ...base, id: 'a', title: 'A', date: '2026-12-09', startTime: '09:00', order: 0 },
    { ...base, id: 'b', title: 'B', date: '2026-12-09', startTime: '10:00', order: 1 },
    { ...base, id: 'c', title: 'C', date: '2026-12-09', startTime: '11:00', order: 2 },
  ];

  const moved = reorderTasks(tasks, '2026-12-09', 'b', 'up');
  assert.deepEqual(moved.sort((x, y) => x.order - y.order).map((t) => t.id), ['b', 'a', 'c']);
});

test('computeWalletTotals and computeYearlySpending compute wallet insights accurately', () => {
  const anchor = new Date(2026, 11, 9);
  const txs: WalletTransaction[] = [
    { id: 't1', type: 'income', amount: 2500, description: 'Freelance', category: 'Freelance', date: '2026-12-09' },
    { id: 't2', type: 'spend', amount: 450, description: 'Groceries', category: 'Food & Drinks', date: '2026-12-09' },
    { id: 't3', type: 'investment', amount: 1000, description: 'Index ETF', category: 'Stocks', date: '2026-12-09' },
    { id: 't4', type: 'savings', amount: 500, description: 'Emergency fund', category: 'Savings', date: '2026-12-09' },
  ];

  const totals = computeWalletTotals(6500, txs, 3100, anchor);
  assert.equal(totals.balance, 7550);
  assert.equal(totals.weeklyIncome, 2500);
  assert.equal(totals.todaySpent, 450);
  assert.equal(totals.dailySpendLimit, 100);
  assert.equal(totals.budgetUsedPercent, 15);

  const yearly = computeYearlySpending(txs, 2026);
  assert.equal(yearly.length, 12);
  assert.equal(yearly[11].amount, 450);
});

test('computeDreamStats, filterDreams, and projectLatLngToSvg behave accurately', () => {
  const dreams: DreamItem[] = [
    { id: 'd1', title: 'Kyoto trip', category: 'Travel', targetCost: 1800, priority: 'urgent', cardColor: '#FF94C2', done: false, latitude: 35.01, longitude: 135.76 },
    { id: 'd2', title: 'Camera', category: 'Personal', targetCost: 900, priority: 'someday', cardColor: '#FCE166', done: true },
  ];

  const stats = computeDreamStats(dreams);
  assert.equal(stats.total, 2);
  assert.equal(stats.done, 1);
  assert.equal(stats.urgent, 1);
  assert.equal(stats.neededAmount, 1800);
  assert.equal(stats.achievedPercent, 50);
  assert.equal(filterDreams(dreams, 'hot').length, 1);

  const pt = projectLatLngToSvg(0, 0, 800, 400);
  assert.deepEqual(pt, { x: 400, y: 200 });
});

test('computeFocusInsights summarizes focus and break sessions', () => {
  const anchor = new Date(2026, 11, 9);
  const history: FocusSessionRecord[] = [
    { id: '1', label: 'Sprint', mode: 'focus', durationMinutes: 25, elapsedSeconds: 1500, completedAt: '2026-12-09' },
    { id: '2', label: 'Rest', mode: 'short-break', durationMinutes: 5, elapsedSeconds: 300, completedAt: '2026-12-09' },
  ];
  const insights = computeFocusInsights(history, '7d', anchor);
  assert.equal(insights.focusSeconds, 1500);
  assert.equal(insights.breakSeconds, 300);
  assert.equal(insights.sessionCount, 1);
  assert.equal(insights.dailyBars.length, 7);
});

test('calendar grids, pulse, seed data, and formatters work reliably', () => {
  const dec2026 = buildMonthGrid(2026, 11);
  assert.equal(dec2026.length % 7, 0);
  assert.equal(dec2026.filter((c) => c.inCurrentMonth).length, 31);

  const week = buildWeekGrid('2026-12-09');
  assert.equal(week.length, 7);
  assert.equal(week[0].dateKey, '2026-12-07'); // Monday first!
  assert.equal(week[6].dateKey, '2026-12-13');

  assert.equal(formatDuration(95), '1h 35m');
  assert.equal(formatCurrency(6500, 'INR', 2), '₹6,500.00');
  assert.equal(formatTimerClock(899), '14:59');

  const seed = createInitialPlannerState();
  assert.ok(seed.tasks.length > 0);
  assert.ok(seed.habits.length >= 4);
  assert.ok(seed.templates.length >= 3);
  assert.ok(seed.dreams.length > 0);
  assert.ok(computeCategoryStats(seed.tasks).length > 0);
  assert.equal(computeFocusPulse(seed.tasks, new Date(), 7).length, 7);
});

test('computeDreamVaultProgress links savings transactions to dream vaults and reduces needed total', () => {
  const dreams: DreamItem[] = [
    { id: 'd1', title: 'Kyoto', category: 'Travel', targetCost: 10000, priority: 'urgent', cardColor: '#FF94C2', done: false },
    { id: 'd2', title: 'Camera', category: 'Personal', targetCost: 5000, priority: 'soon', cardColor: '#FCE166', done: false },
    { id: 'd3', title: 'Pottery', category: 'Culture', targetCost: 2000, priority: 'someday', cardColor: '#B9F27C', done: true },
  ];
  const txs: WalletTransaction[] = [
    { id: 't1', type: 'savings', amount: 3000, description: 'Kyoto deposit 1', category: 'Travel', date: '2026-12-08', linkedDreamId: 'd1' },
    { id: 't2', type: 'savings', amount: 1500, description: 'Kyoto deposit 2', category: 'Travel', date: '2026-12-09', linkedDreamId: 'd1' },
    { id: 't3', type: 'spend', amount: 900, description: 'Ignored spend', category: 'Food', date: '2026-12-09', linkedDreamId: 'd2' },
    { id: 't4', type: 'savings', amount: 8000, description: 'Unlinked emergency', category: 'Emergency', date: '2026-12-09' },
  ];

  const vault = computeDreamVaultProgress(dreams, txs);
  assert.equal(vault.byDreamId.d1.savedAmount, 4500);
  assert.equal(vault.byDreamId.d1.remainingAmount, 5500);
  assert.equal(vault.byDreamId.d1.percent, 45);
  assert.equal(vault.byDreamId.d1.depositCount, 2);
  assert.equal(vault.byDreamId.d2.savedAmount, 0);
  assert.equal(vault.totalEarmarked, 4500);
  assert.equal(vault.totalRemainingNeeded, 10500);

  const stats = computeDreamStats(dreams, txs);
  assert.equal(stats.neededAmount, 10500);
  assert.equal(stats.savedTotal, 4500);
});

test('computeHabitStreak handles consecutive streaks, freeze days, and morning grace period', () => {
  const habit: DailyHabit = {
    id: 'h1',
    title: 'Read',
    icon: 'book',
    color: '#80EFE6',
    completedDates: ['2026-12-05', '2026-12-06', '2026-12-08'],
    freezeDates: ['2026-12-07'],
  };

  // On 2026-12-09 morning (not checked today yet): 12-08 (done) -> 12-07 (freeze bridges) -> 12-06 (done) -> 12-05 (done) = 3
  const morning = computeHabitStreak(habit, '2026-12-09');
  assert.equal(morning.completedToday, false);
  assert.equal(morning.currentStreak, 3);
  assert.equal(morning.bestStreak, 3);

  // Checking today extends streak to 4
  const afterCheck = computeHabitStreak(
    { ...habit, completedDates: [...habit.completedDates, '2026-12-09'] },
    '2026-12-09'
  );
  assert.equal(afterCheck.completedToday, true);
  assert.equal(afterCheck.currentStreak, 4);
});

test('buildHabitHeatmap builds aligned 12-week grid with intensity levels', () => {
  const anchor = new Date(2026, 11, 9); // Wed Dec 9 2026
  const habits: DailyHabit[] = [
    { id: 'h1', title: 'A', icon: 'sun', color: '#FCE166', completedDates: ['2026-12-09', '2026-12-08'], freezeDates: [] },
    { id: 'h2', title: 'B', icon: 'book', color: '#80EFE6', completedDates: ['2026-12-09'], freezeDates: [] },
  ];

  const cells = buildHabitHeatmap(habits, anchor, 12);
  assert.equal(cells.length, 84);
  const todayCell = cells.find((c) => c.dateKey === '2026-12-09');
  assert.ok(todayCell);
  assert.equal(todayCell.isToday, true);
  assert.equal(todayCell.level, 4);
  const yestCell = cells.find((c) => c.dateKey === '2026-12-08');
  assert.ok(yestCell);
  assert.equal(yestCell.level, 2);
});

test('findTaskTimeConflicts and buildTasksFromTemplate handle overlaps and instantiation cleanly', () => {
  const existing: PlannerTask[] = [
    {
      id: 't1',
      title: 'Deep work',
      icon: 'laptop',
      date: '2026-12-09',
      startTime: '10:00',
      endTime: '11:30',
      durationMinutes: 90,
      category: 'Code',
      repeat: 'None',
      alarmEnabled: false,
      completed: false,
      order: 0,
    },
  ];

  // Exact adjacency (11:30-12:00) is NOT a conflict
  assert.equal(findTaskTimeConflicts(existing, '2026-12-09', '11:30', '12:00').length, 0);
  // Overlap (11:00-12:00) IS a conflict
  assert.equal(findTaskTimeConflicts(existing, '2026-12-09', '11:00', '12:00').length, 1);
  // Excluding self when editing avoids false positive
  assert.equal(findTaskTimeConflicts(existing, '2026-12-09', '10:30', '11:30', 't1').length, 0);

  const tpl: DayTemplate = {
    id: 'tpl-x',
    name: 'Test Day',
    icon: 'zap',
    color: '#80EFE6',
    blocks: [
      { title: 'Block A', icon: 'sun', startTime: '08:00', endTime: '09:00', durationMinutes: 60, category: 'Health', alarmEnabled: true },
      { title: 'Block B', icon: 'laptop', startTime: '10:00', endTime: '11:00', durationMinutes: 60, category: 'Code', alarmEnabled: false },
    ],
  };
  const created = buildTasksFromTemplate(tpl, offsetDateKeyFrom('2026-12-09', 1), 2);
  assert.equal(created.length, 2);
  assert.equal(created[0].date, '2026-12-10');
  assert.equal(created[0].order, 2);
  assert.equal(created[1].order, 3);
});

test('computeWeeklyReviewSummary aggregates 7-day metrics accurately', () => {
  const seed = createInitialPlannerState();
  const summary = computeWeeklyReviewSummary(seed, new Date());
  assert.ok(summary.tasksTotal > 0);
  assert.ok(summary.focusMinutes > 0);
  assert.ok(summary.habitsHitPercent > 0);
  assert.ok(summary.dreamSaved > 0);
  assert.ok(summary.spotlightDream !== null);
});

test('computeDailyPlannerStreak computes genuine consecutive active days and resets cleanly when empty', () => {
  const empty = createEmptyPlannerState();
  assert.equal(empty.tasks.length, 0);
  assert.equal(empty.habits.length, 0);
  assert.equal(empty.transactions.length, 0);
  assert.equal(empty.dreams.length, 0);
  assert.equal(computeDailyPlannerStreak(empty.tasks, empty.habits, '2026-12-09'), 0);

  const baseTask: Omit<PlannerTask, 'id' | 'date' | 'completed'> = {
    title: 'Work',
    icon: 'laptop',
    startTime: '09:00',
    endTime: '10:00',
    durationMinutes: 60,
    category: 'Code',
    repeat: 'None',
    alarmEnabled: false,
    order: 0,
  };

  // Yesterday + 2 days ago done, today not done yet -> morning grace shows 2
  const tasksMorning: PlannerTask[] = [
    { ...baseTask, id: '1', date: '2026-12-08', completed: true },
    { ...baseTask, id: '2', date: '2026-12-07', completed: true },
    { ...baseTask, id: '3', date: '2026-12-09', completed: false },
  ];
  assert.equal(computeDailyPlannerStreak(tasksMorning, [], '2026-12-09'), 2);

  // Complete today's task -> immediately bumps to 3
  const tasksDoneToday = tasksMorning.map((t) => (t.id === '3' ? { ...t, completed: true } : t));
  assert.equal(computeDailyPlannerStreak(tasksDoneToday, [], '2026-12-09'), 3);

  // Gap breaks streak cleanly (today done, yesterday missed, 2 days ago done -> 1)
  const tasksWithGap: PlannerTask[] = [
    { ...baseTask, id: '1', date: '2026-12-07', completed: true },
    { ...baseTask, id: '2', date: '2026-12-09', completed: true },
  ];
  assert.equal(computeDailyPlannerStreak(tasksWithGap, [], '2026-12-09'), 1);
});
