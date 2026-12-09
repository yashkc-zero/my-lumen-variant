import type {
  CurrencyCode,
  DailyHabit,
  DayTemplate,
  DreamItem,
  FocusSessionRecord,
  PlannerState,
  PlannerTask,
  WalletTransaction,
} from '../types';

export const CURRENCY_META: Record<CurrencyCode, { symbol: string; label: string; name: string }> = {
  INR: { symbol: '₹', label: 'INR', name: 'Indian Rupee' },
  USD: { symbol: '$', label: 'USD', name: 'US Dollar' },
  EUR: { symbol: '€', label: 'EUR', name: 'Euro' },
  GBP: { symbol: '£', label: 'GBP', name: 'British Pound' },
  JPY: { symbol: '¥', label: 'JPY', name: 'Japanese Yen' },
  CAD: { symbol: 'C$', label: 'CAD', name: 'Canadian Dollar' },
  AUD: { symbol: 'A$', label: 'AUD', name: 'Australian Dollar' },
};

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function offsetDateKeyFrom(dateKey: string, daysOffset: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const shifted = new Date(y, m - 1, d + daysOffset);
  return toDateKey(shifted);
}

export function timeToMinutes(time24: string): number {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(23 * 60 + 59, h * 60 + m));
}

export function minutesToTime24(totalMinutes: number): string {
  const clamped = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function computeDurationBetween(startTime: string, endTime: string): number {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  if (end > start) return end - start;
  return 30;
}

export function formatDuration(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatDurationFull(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${hours}h ${mins}m`;
}

export function formatSecondsCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  const mins = Math.floor(safe / 60);
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins === 0 ? `${hrs}h` : `${hrs}h ${remMins}m`;
}

export function formatCurrency(amount: number, currency: CurrencyCode, decimals = 0): string {
  const symbol = CURRENCY_META[currency]?.symbol ?? '$';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${sign}${symbol}${formatted}`;
}

export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function calculateDayCyclePercent(
  now: Date,
  startHour = 8,
  endHour = 20
): number {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = startHour * 60;
  const endMinutes = endHour * 60;
  if (endMinutes <= startMinutes) return 0;
  const ratio = (currentMinutes - startMinutes) / (endMinutes - startMinutes);
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

export interface TodaySummary {
  totalCount: number;
  completedCount: number;
  plannedMinutes: number;
  completedMinutes: number;
  freeMinutes: number;
  completionPercent: number;
  focusCompletionPercent: number;
  upNextTask: PlannerTask | null;
}

export function computeTodaySummary(
  tasks: PlannerTask[],
  todayKey: string,
  dayStartHour = 8,
  dayEndHour = 20
): TodaySummary {
  const todayTasks = tasks
    .filter((t) => t.date === todayKey)
    .sort((a, b) => a.order - b.order || a.startTime.localeCompare(b.startTime));

  const totalCount = todayTasks.length;
  const completedCount = todayTasks.filter((t) => t.completed).length;
  const plannedMinutes = todayTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const completedMinutes = todayTasks
    .filter((t) => t.completed)
    .reduce((sum, t) => sum + t.durationMinutes, 0);

  const cycleMinutes = Math.max(60, (dayEndHour - dayStartHour) * 60);
  const freeMinutes = Math.max(0, cycleMinutes - plannedMinutes);
  const completionPercent = totalCount === 0 ? 0 : Math.round((completedCount / totalCount) * 100);
  const focusCompletionPercent =
    plannedMinutes === 0 ? 0 : Math.round((completedMinutes / plannedMinutes) * 100);

  const upNextTask = todayTasks.find((t) => !t.completed) ?? null;

  return {
    totalCount,
    completedCount,
    plannedMinutes,
    completedMinutes,
    freeMinutes,
    completionPercent,
    focusCompletionPercent,
    upNextTask,
  };
}

export function reorderTasks(
  allTasks: PlannerTask[],
  dateKey: string,
  fromId: string,
  direction: 'up' | 'down'
): PlannerTask[] {
  const dayTasks = allTasks
    .filter((t) => t.date === dateKey)
    .sort((a, b) => a.order - b.order || a.startTime.localeCompare(b.startTime));

  const index = dayTasks.findIndex((t) => t.id === fromId);
  if (index === -1) return allTasks;
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= dayTasks.length) return allTasks;

  const swapped = [...dayTasks];
  const [moved] = swapped.splice(index, 1);
  swapped.splice(targetIndex, 0, moved);

  const orderMap = new Map<string, number>();
  swapped.forEach((task, idx) => orderMap.set(task.id, idx));

  return allTasks.map((task) =>
    orderMap.has(task.id) ? { ...task, order: orderMap.get(task.id)! } : task
  );
}

export interface CategoryStat {
  category: string;
  plannedMinutes: number;
  completedMinutes: number;
  count: number;
  sharePercent: number;
}

export function computeCategoryStats(tasks: PlannerTask[]): CategoryStat[] {
  const totalPlanned = tasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const map = new Map<string, { planned: number; completed: number; count: number }>();

  for (const task of tasks) {
    const existing = map.get(task.category) ?? { planned: 0, completed: 0, count: 0 };
    existing.planned += task.durationMinutes;
    if (task.completed) existing.completed += task.durationMinutes;
    existing.count += 1;
    map.set(task.category, existing);
  }

  return Array.from(map.entries())
    .map(([category, val]) => ({
      category,
      plannedMinutes: val.planned,
      completedMinutes: val.completed,
      count: val.count,
      sharePercent: totalPlanned === 0 ? 0 : Math.round((val.planned / totalPlanned) * 100),
    }))
    .sort((a, b) => b.plannedMinutes - a.plannedMinutes);
}

export interface DailyPulsePoint {
  dateKey: string;
  dayNumber: number;
  weekdayShort: string;
  weekdayInitial: string;
  plannedHours: number;
  completedHours: number;
  completionRate: number;
  isToday: boolean;
}

export function computeFocusPulse(
  tasks: PlannerTask[],
  anchorDate: Date,
  days = 7
): DailyPulsePoint[] {
  const result: DailyPulsePoint[] = [];
  const todayKey = toDateKey(anchorDate);

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - i);
    const key = toDateKey(d);
    const dayTasks = tasks.filter((t) => t.date === key);
    const plannedMins = dayTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
    const completedMins = dayTasks
      .filter((t) => t.completed)
      .reduce((sum, t) => sum + t.durationMinutes, 0);
    const completedCount = dayTasks.filter((t) => t.completed).length;
    const completionRate =
      dayTasks.length === 0 ? 0 : Math.round((completedCount / dayTasks.length) * 100);
    const weekdayShort = d.toLocaleDateString('en-US', { weekday: 'short' });

    result.push({
      dateKey: key,
      dayNumber: d.getDate(),
      weekdayShort,
      weekdayInitial: weekdayShort.slice(0, 1),
      plannedHours: Number((plannedMins / 60).toFixed(1)),
      completedHours: Number((completedMins / 60).toFixed(1)),
      completionRate,
      isToday: key === todayKey,
    });
  }

  return result;
}

export interface WalletTotals {
  balance: number;
  income: number;
  spent: number;
  invested: number;
  saved: number;
  weeklyIncome: number;
  monthSpent: number;
  todaySpent: number;
  dailySpendLimit: number;
  budgetUsedPercent: number;
}

export function computeWalletTotals(
  startingBalance: number,
  transactions: WalletTransaction[],
  monthlyBudget = 2000,
  anchorDate: Date = new Date()
): WalletTotals {
  let income = 0;
  let spent = 0;
  let invested = 0;
  let saved = 0;
  let weeklyIncome = 0;
  let monthSpent = 0;
  let todaySpent = 0;

  const todayKey = toDateKey(anchorDate);
  const monthPrefix = todayKey.slice(0, 7);
  const weekCutoff = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - 6);
  const weekCutoffKey = toDateKey(weekCutoff);
  const daysInMonth = new Date(anchorDate.getFullYear(), anchorDate.getMonth() + 1, 0).getDate();

  for (const tx of transactions) {
    if (tx.type === 'income') {
      income += tx.amount;
      if (tx.date >= weekCutoffKey && tx.date <= todayKey) {
        weeklyIncome += tx.amount;
      }
    } else if (tx.type === 'spend') {
      spent += tx.amount;
      if (tx.date.startsWith(monthPrefix)) monthSpent += tx.amount;
      if (tx.date === todayKey) todaySpent += tx.amount;
    } else if (tx.type === 'investment') {
      invested += tx.amount;
    } else if (tx.type === 'savings') {
      saved += tx.amount;
    }
  }

  const balance = startingBalance + income - spent - invested;
  const dailySpendLimit = monthlyBudget > 0 ? Math.round(monthlyBudget / daysInMonth) : 0;
  const budgetUsedPercent =
    monthlyBudget > 0 ? Math.min(100, Math.round((monthSpent / monthlyBudget) * 100)) : 0;

  return {
    balance,
    income,
    spent,
    invested,
    saved,
    weeklyIncome,
    monthSpent,
    todaySpent,
    dailySpendLimit,
    budgetUsedPercent,
  };
}

export interface MonthlySpendPoint {
  monthIndex: number;
  label: string;
  monthName: string;
  amount: number;
}

export function computeYearlySpending(
  transactions: WalletTransaction[],
  year: number
): MonthlySpendPoint[] {
  const months = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
  const fullNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const totals = new Array<number>(12).fill(0);

  for (const tx of transactions) {
    if (tx.type !== 'spend') continue;
    const [yStr, mStr] = tx.date.split('-');
    if (Number(yStr) === year) {
      const idx = Number(mStr) - 1;
      if (idx >= 0 && idx < 12) {
        totals[idx] += tx.amount;
      }
    }
  }

  return months.map((label, idx) => ({
    monthIndex: idx,
    label,
    monthName: fullNames[idx],
    amount: totals[idx],
  }));
}

export interface DreamVaultEntry {
  savedAmount: number;
  remainingAmount: number;
  percent: number;
  depositCount: number;
}

export interface DreamVaultSummary {
  byDreamId: Record<string, DreamVaultEntry>;
  totalEarmarked: number;
  totalRemainingNeeded: number;
}

export function computeDreamVaultProgress(
  dreams: DreamItem[],
  transactions: WalletTransaction[]
): DreamVaultSummary {
  const depositsByDream = new Map<string, { sum: number; count: number }>();

  for (const tx of transactions) {
    if (tx.type !== 'savings' || !tx.linkedDreamId) continue;
    const prev = depositsByDream.get(tx.linkedDreamId) ?? { sum: 0, count: 0 };
    prev.sum += Math.max(0, tx.amount);
    prev.count += 1;
    depositsByDream.set(tx.linkedDreamId, prev);
  }

  const byDreamId: Record<string, DreamVaultEntry> = {};
  let totalEarmarked = 0;
  let totalRemainingNeeded = 0;

  for (const dream of dreams) {
    const dep = depositsByDream.get(dream.id) ?? { sum: 0, count: 0 };
    const savedAmount = Math.max(0, dep.sum);
    const target = Math.max(0, dream.targetCost);
    const remainingAmount = Math.max(0, target - savedAmount);
    const percent =
      target === 0
        ? dream.done
          ? 100
          : 0
        : Math.min(100, Math.round((savedAmount / target) * 100));

    byDreamId[dream.id] = {
      savedAmount,
      remainingAmount,
      percent,
      depositCount: dep.count,
    };

    totalEarmarked += savedAmount;
    if (!dream.done) {
      totalRemainingNeeded += remainingAmount;
    }
  }

  return { byDreamId, totalEarmarked, totalRemainingNeeded };
}

export interface DreamStats {
  total: number;
  done: number;
  urgent: number;
  neededAmount: number;
  savedTotal: number;
  achievedPercent: number;
}

export function computeDreamStats(
  dreams: DreamItem[],
  transactions?: WalletTransaction[]
): DreamStats {
  const total = dreams.length;
  const done = dreams.filter((d) => d.done).length;
  const vault = transactions ? computeDreamVaultProgress(dreams, transactions) : null;

  return {
    total,
    done,
    urgent: dreams.filter((d) => d.priority === 'urgent' && !d.done).length,
    neededAmount: vault
      ? vault.totalRemainingNeeded
      : dreams.filter((d) => !d.done).reduce((sum, d) => sum + Math.max(0, d.targetCost), 0),
    savedTotal: vault ? vault.totalEarmarked : 0,
    achievedPercent: total === 0 ? 0 : Math.round((done / total) * 100),
  };
}

export type DreamFilter = 'all' | 'todo' | 'done' | 'hot';

export function filterDreams(dreams: DreamItem[], filter: DreamFilter): DreamItem[] {
  switch (filter) {
    case 'todo':
      return dreams.filter((d) => !d.done);
    case 'done':
      return dreams.filter((d) => d.done);
    case 'hot':
      return dreams.filter((d) => d.priority === 'urgent' && !d.done);
    default:
      return dreams;
  }
}

export interface FocusInsightsSummary {
  focusSeconds: number;
  breakSeconds: number;
  sessionCount: number;
  dailyBars: { dateKey: string; label: string; seconds: number; isToday: boolean }[];
}

export function computeFocusInsights(
  history: FocusSessionRecord[],
  range: 'today' | '7d' | '30d',
  anchorDate: Date = new Date()
): FocusInsightsSummary {
  const days = range === 'today' ? 1 : range === '7d' ? 7 : 30;
  const todayKey = toDateKey(anchorDate);
  const cutoff = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - (days - 1));
  const cutoffKey = toDateKey(cutoff);

  const filtered = history.filter((r) => r.completedAt >= cutoffKey && r.completedAt <= todayKey);
  const focusSeconds = filtered
    .filter((r) => r.mode === 'focus')
    .reduce((sum, r) => sum + r.elapsedSeconds, 0);
  const breakSeconds = filtered
    .filter((r) => r.mode !== 'focus')
    .reduce((sum, r) => sum + r.elapsedSeconds, 0);

  const barDays = range === '30d' ? 7 : 7;
  const dailyBars: { dateKey: string; label: string; seconds: number; isToday: boolean }[] = [];
  for (let i = barDays - 1; i >= 0; i--) {
    const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - i);
    const key = toDateKey(d);
    const secs = history
      .filter((r) => r.completedAt === key && r.mode === 'focus')
      .reduce((sum, r) => sum + r.elapsedSeconds, 0);
    dailyBars.push({
      dateKey: key,
      label: d.toLocaleDateString('en-US', { weekday: 'short' }).slice(0, 1),
      seconds: secs,
      isToday: key === todayKey,
    });
  }

  return {
    focusSeconds,
    breakSeconds,
    sessionCount: filtered.filter((r) => r.mode === 'focus').length,
    dailyBars,
  };
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  weekdayShort: string;
  inCurrentMonth: boolean;
}

export function buildMonthGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex, 1);
  const startWeekday = firstDay.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = new Date(year, monthIndex - 1, prevMonthDays - i);
    cells.push({
      dateKey: toDateKey(d),
      dayNumber: d.getDate(),
      weekdayShort: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex, day);
    cells.push({
      dateKey: toDateKey(d),
      dayNumber: day,
      weekdayShort: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      inCurrentMonth: true,
    });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    const trailing = 7 - remainder;
    for (let day = 1; day <= trailing; day++) {
      const d = new Date(year, monthIndex + 1, day);
      cells.push({
        dateKey: toDateKey(d),
        dayNumber: day,
        weekdayShort: d.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        inCurrentMonth: false,
      });
    }
  }

  return cells;
}

export function buildWeekGrid(anchorDateKey: string): CalendarCell[] {
  const [y, m, d] = anchorDateKey.split('-').map(Number);
  const anchor = new Date(y, m - 1, d);
  // Monday-first week like the screenshot (MON..SUN)
  const day = anchor.getDay();
  const mondayOffset = day === 0 ? 6 : day - 1;
  const cells: CalendarCell[] = [];

  for (let i = 0; i < 7; i++) {
    const date = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - mondayOffset + i);
    cells.push({
      dateKey: toDateKey(date),
      dayNumber: date.getDate(),
      weekdayShort: date.toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
      inCurrentMonth: date.getMonth() === anchor.getMonth(),
    });
  }

  return cells;
}

export function projectLatLngToSvg(lat: number, lng: number, width = 800, height = 400): { x: number; y: number } {
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const clampedLng = Math.max(-180, Math.min(180, lng));
  const x = ((clampedLng + 180) / 360) * width;
  const y = ((90 - clampedLat) / 180) * height;
  return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
}

export function formatTimerClock(remainingSeconds: number): string {
  const safe = Math.max(0, Math.floor(remainingSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export interface HabitStreakInfo {
  currentStreak: number;
  bestStreak: number;
  completedToday: boolean;
  frozenToday: boolean;
  totalCheckins: number;
}

export function computeHabitStreak(
  habit: DailyHabit,
  anchorDateKey: string
): HabitStreakInfo {
  const doneSet = new Set(habit.completedDates);
  const freezeSet = new Set(habit.freezeDates);
  const completedToday = doneSet.has(anchorDateKey);
  const frozenToday = freezeSet.has(anchorDateKey);

  // Start from today if completed or frozen; otherwise start from yesterday so morning streak isn't lost
  let cursor = completedToday || frozenToday ? anchorDateKey : offsetDateKeyFrom(anchorDateKey, -1);
  let currentStreak = 0;

  for (let i = 0; i < 400; i++) {
    if (doneSet.has(cursor)) {
      currentStreak += 1;
      cursor = offsetDateKeyFrom(cursor, -1);
    } else if (freezeSet.has(cursor)) {
      // Freeze day preserves the chain without inflating completed count
      cursor = offsetDateKeyFrom(cursor, -1);
    } else {
      break;
    }
  }

  // Compute best streak across all recorded dates
  const allDates = Array.from(new Set([...habit.completedDates, ...habit.freezeDates])).sort();
  let bestStreak = currentStreak;
  let running = 0;
  let prevDate: string | null = null;

  for (const d of allDates) {
    const isConsecutive = prevDate !== null && offsetDateKeyFrom(prevDate, 1) === d;
    if (!isConsecutive) {
      running = 0;
    }
    if (doneSet.has(d)) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    }
    prevDate = d;
  }

  return {
    currentStreak,
    bestStreak,
    completedToday,
    frozenToday,
    totalCheckins: doneSet.size,
  };
}

export interface HabitHeatmapCell {
  dateKey: string;
  completedCount: number;
  totalHabits: number;
  ratio: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  isFuture: boolean;
}

export function buildHabitHeatmap(
  habits: DailyHabit[],
  anchorDate: Date = new Date(),
  weeks = 12
): HabitHeatmapCell[] {
  const todayKey = toDateKey(anchorDate);
  // Align end of grid to the Sunday of the current week (Monday-first weeks)
  const dayOfWeek = anchorDate.getDay(); // 0=Sun..6=Sat
  const daysToSunday = dayOfWeek === 0 ? 0 : 7 - dayOfWeek;
  const endSunday = new Date(
    anchorDate.getFullYear(),
    anchorDate.getMonth(),
    anchorDate.getDate() + daysToSunday
  );
  const totalDays = weeks * 7;
  const startMonday = new Date(
    endSunday.getFullYear(),
    endSunday.getMonth(),
    endSunday.getDate() - (totalDays - 1)
  );

  const countByDate = new Map<string, number>();
  for (const habit of habits) {
    for (const dateKey of new Set(habit.completedDates)) {
      countByDate.set(dateKey, (countByDate.get(dateKey) ?? 0) + 1);
    }
  }

  const totalHabits = habits.length;
  const cells: HabitHeatmapCell[] = [];

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(
      startMonday.getFullYear(),
      startMonday.getMonth(),
      startMonday.getDate() + i
    );
    const key = toDateKey(d);
    const isFuture = key > todayKey;
    const completedCount = isFuture ? 0 : (countByDate.get(key) ?? 0);
    const ratio = totalHabits === 0 ? 0 : Math.min(1, completedCount / totalHabits);
    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (!isFuture && completedCount > 0) {
      if (ratio >= 0.99) level = 4;
      else if (ratio >= 0.66) level = 3;
      else if (ratio >= 0.34) level = 2;
      else level = 1;
    }
    cells.push({
      dateKey: key,
      completedCount,
      totalHabits,
      ratio,
      level,
      isToday: key === todayKey,
      isFuture,
    });
  }

  return cells;
}

export function findTaskTimeConflicts(
  tasks: PlannerTask[],
  dateKey: string,
  startTime: string,
  endTime: string,
  excludeTaskId?: string
): PlannerTask[] {
  const newStart = timeToMinutes(startTime);
  const rawEnd = timeToMinutes(endTime);
  const newEnd = rawEnd > newStart ? rawEnd : newStart + 30;

  return tasks
    .filter((t) => {
      if (t.date !== dateKey) return false;
      if (excludeTaskId && t.id === excludeTaskId) return false;
      const tStart = timeToMinutes(t.startTime);
      const tRawEnd = timeToMinutes(t.endTime);
      const tEnd = tRawEnd > tStart ? tRawEnd : tStart + Math.max(15, t.durationMinutes);
      return newStart < tEnd && tStart < newEnd;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
}

export function buildTasksFromTemplate(
  template: DayTemplate,
  targetDateKey: string,
  existingDayCount: number
): PlannerTask[] {
  const stamp = Date.now();
  return template.blocks.map((block, idx) => ({
    id: `task-tpl-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
    title: block.title,
    icon: block.icon,
    date: targetDateKey,
    startTime: block.startTime,
    endTime: block.endTime,
    durationMinutes: block.durationMinutes,
    category: block.category,
    repeat: 'None',
    alarmEnabled: block.alarmEnabled,
    completed: false,
    notes: block.notes,
    order: existingDayCount + idx,
  }));
}

export interface WeeklyReviewSummary {
  weekStartKey: string;
  weekEndKey: string;
  tasksCompleted: number;
  tasksTotal: number;
  completionRate: number;
  unfinishedTasks: PlannerTask[];
  focusMinutes: number;
  habitsHitCount: number;
  habitsPossibleCount: number;
  habitsHitPercent: number;
  moneySpent: number;
  dreamSaved: number;
  spotlightDream: DreamItem | null;
}

export function computeWeeklyReviewSummary(
  state: PlannerState,
  anchorDate: Date = new Date()
): WeeklyReviewSummary {
  const weekEndKey = toDateKey(anchorDate);
  const start = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - 6);
  const weekStartKey = toDateKey(start);

  const windowTasks = state.tasks.filter(
    (t) => t.date >= weekStartKey && t.date <= weekEndKey
  );
  const tasksTotal = windowTasks.length;
  const tasksCompleted = windowTasks.filter((t) => t.completed).length;
  const completionRate = tasksTotal === 0 ? 0 : Math.round((tasksCompleted / tasksTotal) * 100);

  const unfinishedTasks = windowTasks
    .filter((t) => !t.completed)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));

  const focusSeconds = state.focusHistory
    .filter((f) => f.mode === 'focus' && f.completedAt >= weekStartKey && f.completedAt <= weekEndKey)
    .reduce((sum, f) => sum + f.elapsedSeconds, 0);
  const focusMinutes = Math.round(focusSeconds / 60);

  const dateKeysInWeek: string[] = [];
  for (let i = 0; i < 7; i++) {
    dateKeysInWeek.push(offsetDateKeyFrom(weekStartKey, i));
  }
  const weekDateSet = new Set(dateKeysInWeek);

  const habitsPossibleCount = state.habits.length * 7;
  let habitsHitCount = 0;
  for (const habit of state.habits) {
    for (const d of new Set(habit.completedDates)) {
      if (weekDateSet.has(d)) habitsHitCount += 1;
    }
  }
  const habitsHitPercent =
    habitsPossibleCount === 0 ? 0 : Math.round((habitsHitCount / habitsPossibleCount) * 100);

  const windowTxs = state.transactions.filter(
    (tx) => tx.date >= weekStartKey && tx.date <= weekEndKey
  );
  const moneySpent = windowTxs
    .filter((tx) => tx.type === 'spend')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const dreamSaved = windowTxs
    .filter((tx) => tx.type === 'savings' && Boolean(tx.linkedDreamId))
    .reduce((sum, tx) => sum + tx.amount, 0);

  const priorityRank: Record<string, number> = { urgent: 0, soon: 1, someday: 2 };
  const spotlightDream =
    state.dreams
      .filter((d) => !d.done)
      .sort((a, b) => (priorityRank[a.priority] ?? 9) - (priorityRank[b.priority] ?? 9))[0] ?? null;

  return {
    weekStartKey,
    weekEndKey,
    tasksCompleted,
    tasksTotal,
    completionRate,
    unfinishedTasks,
    focusMinutes,
    habitsHitCount,
    habitsPossibleCount,
    habitsHitPercent,
    moneySpent,
    dreamSaved,
    spotlightDream,
  };
}

/**
 * Computes the genuine consecutive day streak across completed tasks and daily habits.
 * - A day counts as active if at least one scheduled task is completed OR at least one habit is checked off.
 * - Includes morning grace: if nothing is completed yet today, counts the active streak ending yesterday.
 * - Pure rest days (all tracked habits frozen) bridge the streak without incrementing it.
 */
export function computeDailyPlannerStreak(
  tasks: PlannerTask[],
  habits: DailyHabit[],
  todayKey: string
): number {
  const activeDates = new Set<string>();
  for (const task of tasks) {
    if (task.completed && task.date) {
      activeDates.add(task.date);
    }
  }
  for (const habit of habits) {
    for (const dateKey of habit.completedDates) {
      if (dateKey) activeDates.add(dateKey);
    }
  }

  const freezeDates = new Set<string>();
  if (habits.length > 0) {
    const freezeCount = new Map<string, number>();
    for (const habit of habits) {
      for (const dateKey of new Set(habit.freezeDates)) {
        freezeCount.set(dateKey, (freezeCount.get(dateKey) ?? 0) + 1);
      }
    }
    for (const [dateKey, count] of freezeCount.entries()) {
      if (count >= habits.length) freezeDates.add(dateKey);
    }
  }

  let cursor = todayKey;
  if (!activeDates.has(todayKey) && !freezeDates.has(todayKey)) {
    const yesterday = offsetDateKeyFrom(todayKey, -1);
    if (!activeDates.has(yesterday) && !freezeDates.has(yesterday)) {
      return 0;
    }
    cursor = yesterday;
  }

  let streak = 0;
  for (let i = 0; i < 366; i++) {
    const key = offsetDateKeyFrom(cursor, -i);
    if (activeDates.has(key)) {
      streak += 1;
    } else if (freezeDates.has(key)) {
      continue;
    } else {
      break;
    }
  }

  return streak;
}

