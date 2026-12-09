import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  Clock,
  Home,
  PiggyBank,
  Plus,
  Repeat,
  Search,
  Settings,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type {
  CurrencyCode,
  DreamItem,
  PlannerSettings,
  RecurringRule,
  TransactionType,
  WalletTransaction,
} from '../types';
import {
  CURRENCY_META,
  computeDreamVaultProgress,
  computeWalletTotals,
  computeYearlySpending,
  formatCurrency,
  toDateKey,
} from '../utils/plannerLogic';
import { useCountUp } from '../hooks/useCountUp';
import { spawnTapRipple } from '../utils/tapRipple';

interface WalletViewProps {
  transactions: WalletTransaction[];
  recurringRules: RecurringRule[];
  dreams: DreamItem[];
  settings: PlannerSettings;
  onAddTransaction: (tx: Omit<WalletTransaction, 'id'>) => void;
  onDeleteTransaction: (id: string) => void;
  onAddRecurring: (rule: Omit<RecurringRule, 'id'>) => void;
  onDeleteRecurring: (id: string) => void;
  onUpdateSettings: (patch: Partial<PlannerSettings>) => void;
  onClose: () => void;
}

type WalletTab = 'home' | 'analytics' | 'history' | 'settings';
const WALLET_TAB_ORDER: WalletTab[] = ['home', 'analytics', 'history', 'settings'];

const DEFAULT_TX_CATEGORIES: Record<TransactionType, string[]> = {
  income: ['Salary', 'Freelance', 'Bonus', 'Refund', 'Other Income'],
  spend: ['Food & Drinks', 'Transport', 'Shopping', 'Housing', 'Health', 'Subscriptions', 'Fun'],
  investment: ['Stocks', 'Crypto', 'Retirement', 'Gold', 'Other Investment'],
  savings: ['Emergency Fund', 'Travel Vault', 'Home Downpayment', 'Goal Reserve'],
};

const CURRENCIES: CurrencyCode[] = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CAD', 'AUD'];

export const WalletView: React.FC<WalletViewProps> = ({
  transactions,
  recurringRules,
  dreams,
  settings,
  onAddTransaction,
  onDeleteTransaction,
  onAddRecurring,
  onDeleteRecurring,
  onUpdateSettings,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<WalletTab>('home');
  const [tabDir, setTabDir] = useState<'right' | 'left'>('right');
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState(String(settings.monthlyBudget));
  const [editingBalance, setEditingBalance] = useState(false);
  const [balanceDraft, setBalanceDraft] = useState(String(settings.startingBalance));
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(new Date().getMonth());
  const [searchQuery, setSearchQuery] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | TransactionType>('all');

  // Add transaction form state
  const [txType, setTxType] = useState<TransactionType>('spend');
  const [txAmount, setTxAmount] = useState('');
  const [txDesc, setTxDesc] = useState('');
  const [txDate, setTxDate] = useState(() => toDateKey(new Date()));
  const [txCategory, setTxCategory] = useState('Food & Drinks');
  const [txLinkedDreamId, setTxLinkedDreamId] = useState<string>('');
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [txError, setTxError] = useState('');

  // Recurring rule quick add
  const [recTitle, setRecTitle] = useState('');
  const [recAmount, setRecAmount] = useState('');
  const [recType, setRecType] = useState<TransactionType>('spend');

  const switchSubTab = (next: WalletTab) => {
    if (next === subTab) return;
    const prevIdx = WALLET_TAB_ORDER.indexOf(subTab);
    const nextIdx = WALLET_TAB_ORDER.indexOf(next);
    setTabDir(nextIdx >= prevIdx ? 'right' : 'left');
    setSubTab(next);
  };

  const now = new Date();
  const totals = useMemo(
    () => computeWalletTotals(settings.startingBalance, transactions, settings.monthlyBudget, now),
    [settings.startingBalance, transactions, settings.monthlyBudget]
  );

  const dreamVaults = useMemo(
    () => computeDreamVaultProgress(dreams, transactions),
    [dreams, transactions]
  );

  const dreamById = useMemo(() => {
    const map = new Map<string, DreamItem>();
    for (const d of dreams) map.set(d.id, d);
    return map;
  }, [dreams]);

  const activeFundedDreams = useMemo(
    () =>
      dreams.filter(
        (d) => (dreamVaults.byDreamId[d.id]?.savedAmount ?? 0) > 0
      ),
    [dreams, dreamVaults]
  );

  // Animated roll-up numbers matching the Lumen Wallet walkthrough video
  const animatedBalance = useCountUp(totals.balance, { durationMs: 420, triggerKey: subTab });
  const animatedIncome = useCountUp(totals.income, { durationMs: 380, triggerKey: subTab });
  const animatedSpent = useCountUp(totals.spent, { durationMs: 380, triggerKey: subTab });
  const animatedBudgetPct = useCountUp(totals.budgetUsedPercent, {
    durationMs: 420,
    triggerKey: subTab,
  });

  const yearlyData = useMemo(
    () => computeYearlySpending(transactions, now.getFullYear()),
    [transactions]
  );
  const maxMonthSpend = Math.max(100, ...yearlyData.map((d) => d.amount));
  const activeMonthPoint = yearlyData[selectedMonthIdx] ?? yearlyData[now.getMonth()];
  const avgMonthSpend = useMemo(() => {
    const nonZero = yearlyData.filter((d) => d.amount > 0);
    if (nonZero.length === 0) return 0;
    return Math.round(nonZero.reduce((s, d) => s + d.amount, 0) / nonZero.length);
  }, [yearlyData]);

  const spendByCategory = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    for (const tx of transactions) {
      if (tx.type !== 'spend') continue;
      const prev = map.get(tx.category) ?? { amount: 0, count: 0 };
      prev.amount += tx.amount;
      prev.count += 1;
      map.set(tx.category, prev);
    }
    return Array.from(map.entries())
      .map(([category, v]) => ({
        category,
        amount: v.amount,
        count: v.count,
        pct: totals.spent > 0 ? Math.round((v.amount / totals.spent) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [transactions, totals.spent]);

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...transactions]
      .filter((tx) => (historyFilter === 'all' ? true : tx.type === historyFilter))
      .filter((tx) =>
        q
          ? tx.description.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q)
          : true
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [transactions, searchQuery, historyFilter]);

  const availableCategories = [
    ...DEFAULT_TX_CATEGORIES[txType],
    ...(settings.customWalletCategories[txType] ?? []),
  ];

  const handleTypeChange = (type: TransactionType) => {
    setTxType(type);
    const cats = [...DEFAULT_TX_CATEGORIES[type], ...(settings.customWalletCategories[type] ?? [])];
    setTxCategory(cats[0] ?? 'Other');
  };

  const handleAddCustomCategory = () => {
    const trimmed = newCatName.trim();
    if (!trimmed) return;
    const existing = settings.customWalletCategories[txType] ?? [];
    if (!existing.includes(trimmed)) {
      onUpdateSettings({
        customWalletCategories: {
          ...settings.customWalletCategories,
          [txType]: [...existing, trimmed],
        },
      });
    }
    setTxCategory(trimmed);
    setNewCatName('');
    setAddingCat(false);
  };

  const handleSubmitTx = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(txAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setTxError('Enter a valid amount greater than 0.');
      return;
    }
    const linkedDream = txType === 'savings' && txLinkedDreamId ? txLinkedDreamId : undefined;
    const desc =
      txDesc.trim() ||
      (linkedDream && dreamById.get(linkedDream)
        ? `Dream Vault: ${dreamById.get(linkedDream)!.title}`
        : txCategory);
    onAddTransaction({
      type: txType,
      amount: numeric,
      description: desc,
      category: txCategory,
      date: txDate,
      linkedDreamId: linkedDream,
    });
    setTxAmount('');
    setTxDesc('');
    setTxLinkedDreamId('');
    setTxError('');
    setShowAddModal(false);
  };

  const handleSaveBudget = () => {
    const val = Number(budgetDraft);
    if (Number.isFinite(val) && val >= 0) {
      onUpdateSettings({ monthlyBudget: val });
    }
    setEditingBudget(false);
  };

  const handleSaveBalance = () => {
    const val = Number(balanceDraft);
    if (Number.isFinite(val)) {
      onUpdateSettings({ startingBalance: val });
    }
    setEditingBalance(false);
  };

  const handleAddRecurringRule = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!recTitle.trim() || !Number.isFinite(amt) || amt <= 0) return;
    onAddRecurring({
      title: recTitle.trim(),
      type: recType,
      amount: amt,
      category: DEFAULT_TX_CATEGORIES[recType][0],
      dayOfMonth: now.getDate(),
    });
    setRecTitle('');
    setRecAmount('');
  };

  const dailyPct =
    totals.dailySpendLimit > 0
      ? Math.min(100, Math.round((totals.todaySpent / totals.dailySpendLimit) * 100))
      : 0;
  const dailyRemaining = Math.max(0, totals.dailySpendLimit - totals.todaySpent);

  // Build SVG polyline points for 12-month chart
  const chartPoints = yearlyData.map((pt, idx) => {
    const x = 24 + (idx / 11) * 552;
    const y = 140 - (pt.amount / maxMonthSpend) * 110;
    return { ...pt, x, y };
  });
  const areaPath =
    chartPoints.length > 0
      ? `M ${chartPoints[0].x} 140 ` +
        chartPoints.map((p) => `L ${p.x} ${p.y}`).join(' ') +
        ` L ${chartPoints[chartPoints.length - 1].x} 140 Z`
      : '';
  const linePath =
    chartPoints.length > 0
      ? `M ${chartPoints[0].x} ${chartPoints[0].y} ` +
        chartPoints.slice(1).map((p) => `L ${p.x} ${p.y}`).join(' ')
      : '';

  const ringRadius = 38;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - Math.min(100, Math.max(0, animatedBudgetPct)) / 100);

  return (
    <div className="h-full flex flex-col relative overflow-hidden">
      {/* Scrollable Wallet Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Full-Bleed Yellow Hero Header (Video Match) */}
        <section className="border-b-2 border-[#18181A] bg-[#FCE166] dark:bg-[#2B2718] text-[#18181A] dark:text-[#FAF7F0]">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-4 pb-5">
            <div className="flex items-start gap-3">
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={onClose}
                aria-label="Back to planner"
                className="neo-btn w-10 h-10 rounded-[4px] bg-[#FAF7F0] dark:bg-[#1E1E24] text-[#18181A] dark:text-[#FAF7F0] flex items-center justify-center shrink-0 mt-0.5"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] font-mono tracking-[0.14em] font-bold opacity-80">
                  LUMEN WALLET
                </p>
                <h1 className="text-xl sm:text-2xl font-display font-extrabold tracking-tight leading-tight">
                  Make money moves.
                </h1>
              </div>
            </div>

            <div className="mt-4">
              <p className="text-[10px] font-mono tracking-[0.14em] font-bold opacity-75">
                TOTAL BALANCE · ALL TIME
              </p>
              <p
                className="mt-1 text-4xl sm:text-5xl font-display font-extrabold font-mono tabular-nums tracking-tight"
                data-testid="wallet-balance-value"
              >
                {formatCurrency(animatedBalance, settings.currency, 2)}
              </p>
              <p className="mt-1 text-xs font-mono font-bold tabular-nums opacity-85 flex items-center gap-1">
                <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                {formatCurrency(totals.weeklyIncome, settings.currency, 2)} income this week
              </p>
            </div>

            {/* Clean 2-Tile Hero Summary (Video Match: INCOME lime + SPENT pink) */}
            <div className="mt-4 grid grid-cols-2 gap-3 max-w-2xl">
              <div className="neo-card-sm rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-3.5 text-[#18181A] dark:text-[#EFFCE0]">
                <p className="text-[10px] font-mono tracking-[0.1em] font-bold opacity-80 flex items-center gap-1">
                  <ArrowDownLeft className="w-3 h-3" />
                  INCOME
                </p>
                <p className="mt-1 text-xl sm:text-2xl font-mono font-extrabold tabular-nums">
                  {formatCurrency(animatedIncome, settings.currency, 0)}
                </p>
              </div>
              <div className="neo-card-sm rounded-[4px] bg-[#FF94C2] dark:bg-[#3A1E2D] p-3.5 text-[#18181A] dark:text-[#FFEBF4]">
                <p className="text-[10px] font-mono tracking-[0.1em] font-bold opacity-80 flex items-center gap-1">
                  <ArrowUpRight className="w-3 h-3" />
                  SPENT
                </p>
                <p className="mt-1 text-xl sm:text-2xl font-mono font-extrabold tabular-nums">
                  {formatCurrency(animatedSpent, settings.currency, 0)}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Sub-Tab Views with Directional Cross-Slide */}
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-5 pb-24">
          <div
            key={subTab}
            className={tabDir === 'right' ? 'animate-tab-right' : 'animate-tab-left'}
          >
            {/* HOME SUB-TAB */}
            {subTab === 'home' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* Monthly Budget Ring Card */}
                <div className="lg:col-span-5 space-y-4">
                  <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5">
                    <div className="flex items-center gap-5">
                      <div className="relative w-24 h-24 shrink-0">
                        <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
                          <circle
                            cx="48"
                            cy="48"
                            r={ringRadius}
                            fill="none"
                            className="stroke-[#18181A]/15 dark:stroke-white/15"
                            strokeWidth="10"
                          />
                          <circle
                            cx="48"
                            cy="48"
                            r={ringRadius}
                            fill="none"
                            stroke={totals.budgetUsedPercent >= 90 ? '#FF6B9D' : '#80EFE6'}
                            strokeWidth="10"
                            strokeDasharray={ringCircumference}
                            strokeDashoffset={ringOffset}
                            strokeLinecap="butt"
                          />
                        </svg>
                        <div className="absolute inset-0 flex items-center justify-center font-mono text-sm font-extrabold tabular-nums">
                          {Math.round(animatedBudgetPct)}%
                        </div>
                      </div>

                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-mono tracking-[0.12em] font-bold opacity-65">
                          MONTHLY BUDGET
                        </p>
                        <p className="mt-1 text-lg font-mono font-extrabold tabular-nums">
                          {formatCurrency(totals.monthSpent, settings.currency, 0)}{' '}
                          <span className="text-sm opacity-60">
                            / {formatCurrency(settings.monthlyBudget, settings.currency, 0)}
                          </span>
                        </p>

                        {!editingBudget ? (
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => {
                              setBudgetDraft(String(settings.monthlyBudget));
                              setEditingBudget(true);
                            }}
                            className="neo-btn mt-3 rounded-[4px] bg-[#FAF7F0] dark:bg-[#2B2B34] px-3 py-1.5 text-xs font-mono font-bold"
                          >
                            EDIT BUDGET
                          </button>
                        ) : (
                          <div className="mt-3 flex items-center gap-2">
                            <input
                              type="number"
                              min={0}
                              aria-label="Monthly budget target"
                              value={budgetDraft}
                              onChange={(e) => setBudgetDraft(e.target.value)}
                              className="neo-input w-28 rounded-[4px] bg-white dark:bg-[#141418] px-2.5 py-1.5 text-xs font-mono font-bold"
                            />
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={handleSaveBudget}
                              className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-bold"
                            >
                              Save
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Compact Invested & Saved Strip */}
                  {(totals.invested > 0 || totals.saved > 0) && (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="neo-card-sm rounded-[4px] bg-[#8FE3F9] dark:bg-[#193038] p-3.5 text-[#18181A] dark:text-[#E9FAFF]">
                        <p className="text-[10px] font-mono font-bold opacity-80 flex items-center gap-1">
                          <TrendingUp className="w-3 h-3" />
                          INVESTED
                        </p>
                        <p className="mt-1 text-lg font-mono font-extrabold tabular-nums">
                          {formatCurrency(totals.invested, settings.currency, 0)}
                        </p>
                      </div>
                      <div className="neo-card-sm rounded-[4px] bg-[#DFD8FF] dark:bg-[#27223B] p-3.5 text-[#18181A] dark:text-[#F1EEFF]">
                        <p className="text-[10px] font-mono font-bold opacity-80 flex items-center gap-1">
                          <PiggyBank className="w-3 h-3" />
                          SAVED
                        </p>
                        <p className="mt-1 text-lg font-mono font-extrabold tabular-nums">
                          {formatCurrency(totals.saved, settings.currency, 0)}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Earmarked Dream Savings Vaults Card */}
                  {activeFundedDreams.length > 0 && (
                    <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-mono tracking-[0.12em] font-bold opacity-70">
                          ★ DREAM VAULTS
                        </p>
                        <span className="text-xs font-mono font-extrabold tabular-nums text-[#7C5CFF] dark:text-[#B4A4FF]">
                          {formatCurrency(dreamVaults.totalEarmarked, settings.currency, 0)} earmarked
                        </span>
                      </div>
                      <div className="space-y-2.5">
                        {activeFundedDreams.slice(0, 3).map((d) => {
                          const v = dreamVaults.byDreamId[d.id];
                          return (
                            <div key={d.id} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold truncate">{d.title}</span>
                                <span className="font-mono font-bold tabular-nums shrink-0 opacity-75">
                                  {formatCurrency(v.savedAmount, settings.currency, 0)} · {v.percent}%
                                </span>
                              </div>
                              <div className="h-2 rounded-[2px] border border-[#18181A] bg-[#FAF7F0] dark:bg-[#141418] overflow-hidden">
                                <div
                                  className="h-full"
                                  style={{
                                    width: `${Math.max(4, v.percent)}%`,
                                    backgroundColor: d.cardColor,
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Spending Categories Card */}
                <div className="lg:col-span-7 neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-base font-display font-extrabold">Spending by category</h2>
                    <span className="text-xs font-mono opacity-65">
                      {spendByCategory.length} active
                    </span>
                  </div>

                  {spendByCategory.length === 0 ? (
                    <div className="py-8 text-center">
                      <p className="text-sm font-semibold">Your wallet starts here.</p>
                      <p className="mt-1 text-xs opacity-65">
                        Tap + to log spending, income, or investments.
                      </p>
                      <button
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => setShowAddModal(true)}
                        className="neo-btn mt-4 rounded-[4px] bg-[#B9F27C] text-[#18181A] px-4 py-2 text-xs font-display font-bold"
                      >
                        Add your first transaction +
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {spendByCategory.map((item) => (
                        <div
                          key={item.category}
                          className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] p-3.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div>
                              <p className="text-sm font-bold">{item.category}</p>
                              <p className="text-xs font-mono opacity-65">
                                {item.count} {item.count === 1 ? 'transaction' : 'transactions'} ·{' '}
                                {item.pct}%
                              </p>
                            </div>
                            <span className="text-base font-mono font-extrabold tabular-nums">
                              {formatCurrency(item.amount, settings.currency, 0)}
                            </span>
                          </div>
                          <div className="mt-2.5 h-2 rounded-[2px] bg-[#18181A]/10 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full bg-[#80EFE6]"
                              style={{ width: `${Math.max(4, item.pct)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ANALYTICS SUB-TAB */}
            {subTab === 'analytics' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* 12 Months Spending Curve */}
                <section className="lg:col-span-7 neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-75">
                        SPENDING · 12 MONTHS
                      </h2>
                      <p className="mt-1 text-sm font-bold">
                        {activeMonthPoint.monthName}:{' '}
                        <span className="font-mono tabular-nums text-[#7C5CFF] dark:text-[#B4A4FF]">
                          {formatCurrency(activeMonthPoint.amount, settings.currency, 0)}
                        </span>
                      </p>
                    </div>
                    <span className="text-xs font-mono font-bold text-[#D94A8C] dark:text-[#FF94C2] tabular-nums">
                      Avg {formatCurrency(avgMonthSpend, settings.currency, 0)}
                    </span>
                  </div>

                  <div className="mt-4">
                    <svg viewBox="0 0 600 175" className="w-full h-44 overflow-visible">
                      {[30, 85, 140].map((y) => (
                        <line
                          key={y}
                          x1="18"
                          y1={y}
                          x2="582"
                          y2={y}
                          className="stroke-[#18181A]/15 dark:stroke-white/15"
                          strokeDasharray="4 4"
                        />
                      ))}
                      <path d={areaPath} fill="#B4A4FF" fillOpacity="0.45" />
                      <path
                        d={linePath}
                        fill="none"
                        stroke="#18181A"
                        className="dark:stroke-[#B4A4FF]"
                        strokeWidth="3"
                      />
                      {chartPoints.map((pt) => {
                        const active = pt.monthIndex === selectedMonthIdx;
                        return (
                          <g
                            key={pt.monthIndex}
                            onClick={() => setSelectedMonthIdx(pt.monthIndex)}
                            className="cursor-pointer"
                          >
                            <circle
                              cx={pt.x}
                              cy={pt.y}
                              r={active ? 7 : 5}
                              fill={active ? '#FF94C2' : '#80EFE6'}
                              stroke="#18181A"
                              strokeWidth="2"
                            />
                            <text
                              x={pt.x}
                              y="164"
                              textAnchor="middle"
                              className={`font-mono text-[11px] font-bold ${
                                active
                                  ? 'fill-[#18181A] dark:fill-[#FCE166]'
                                  : 'fill-[#18181A]/60 dark:fill-white/55'
                              }`}
                            >
                              {pt.label}
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                    <p className="text-xs opacity-65">
                      Tap any month point to inspect its spending total.
                    </p>
                  </div>
                </section>

                {/* Daily Spend Limit Card */}
                <section className="lg:col-span-5 neo-card rounded-[4px] bg-[#DDF9D2] dark:bg-[#20301C] p-5 text-[#18181A] dark:text-[#EFFCE0] space-y-4">
                  <p className="text-xs font-mono tracking-[0.14em] font-bold opacity-80">
                    THIS MONTH BY DAY
                  </p>
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <p className="text-[11px] font-mono font-bold opacity-75">
                        DAILY SPEND LIMIT
                      </p>
                      <p className="mt-1 text-3xl font-mono font-extrabold tabular-nums">
                        {formatCurrency(totals.dailySpendLimit, settings.currency, 0)}
                        <span className="text-sm font-sans font-semibold opacity-75"> / day</span>
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] font-mono font-bold opacity-75">TODAY</p>
                      <p className="mt-1 text-2xl font-mono font-extrabold tabular-nums">
                        {formatCurrency(totals.todaySpent, settings.currency, 0)}
                      </p>
                    </div>
                  </div>

                  <div className="h-3.5 w-full rounded-[2px] border-2 border-[#18181A] bg-white dark:bg-[#17171A] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        dailyPct > 90 ? 'bg-[#FF6B9D]' : 'bg-[#80EFE6]'
                      }`}
                      style={{ width: `${dailyPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono font-bold tabular-nums">
                    <span>{dailyPct}% used today</span>
                    <span>{formatCurrency(dailyRemaining, settings.currency, 0)} left</span>
                  </div>
                </section>
              </div>
            )}

            {/* HISTORY SUB-TAB */}
            {subTab === 'history' && (
              <section className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 opacity-50" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search transactions..."
                      aria-label="Search transactions"
                      className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#15151A] pl-10 pr-3.5 py-2.5 text-sm"
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(['all', 'income', 'spend', 'investment', 'savings'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => setHistoryFilter(f)}
                        className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border-2 border-[#18181A] capitalize whitespace-nowrap shrink-0 ${
                          historyFilter === f
                            ? 'bg-[#FCE166] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                            : 'bg-white dark:bg-[#282831] text-[#18181A] dark:text-[#FAF7F0]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredHistory.length === 0 ? (
                  <p className="py-10 text-center text-sm opacity-65">
                    No matching transactions found.
                  </p>
                ) : (
                  <ul className="space-y-2.5" data-testid="wallet-history-list">
                    {filteredHistory.map((tx) => {
                      const isPositive = tx.type === 'income';
                      return (
                        <li
                          key={tx.id}
                          className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] p-3.5 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">{tx.description}</p>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-mono opacity-70">
                              <span>
                                {tx.type.toUpperCase()} · {tx.category} · {tx.date}
                              </span>
                              {tx.linkedDreamId && dreamById.get(tx.linkedDreamId) && (
                                <span className="rounded-[3px] border border-[#18181A] bg-[#FF94C2] text-[#18181A] px-1.5 py-0.5 text-[10px] font-bold">
                                  ★ {dreamById.get(tx.linkedDreamId)!.title.slice(0, 26)}
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span
                              className={`text-sm font-mono font-extrabold tabular-nums ${
                                isPositive
                                  ? 'text-[#1F7A3E] dark:text-[#B9F27C]'
                                  : 'text-[#C81E4B] dark:text-[#FF94C2]'
                              }`}
                            >
                              {isPositive ? '+' : '-'}
                              {formatCurrency(tx.amount, settings.currency, 2)}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx.id)}
                              aria-label={`Delete transaction "${tx.description}"`}
                              className="w-8 h-8 rounded-[4px] hover:bg-[#FF94C2] hover:text-[#18181A] flex items-center justify-center transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            )}

            {/* SETTINGS SUB-TAB */}
            {subTab === 'settings' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                {/* Money & Currency Card */}
                <section className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-5">
                  <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
                    MONEY &amp; CURRENCY
                  </h2>

                  <div className="flex items-center justify-between gap-3 pb-4 border-b border-[#18181A]/15 dark:border-white/10">
                    <div>
                      <p className="text-sm font-bold">Main starting balance</p>
                      <p className="text-xs font-mono opacity-70 tabular-nums">
                        {formatCurrency(settings.startingBalance, settings.currency, 0)}
                      </p>
                    </div>
                    {!editingBalance ? (
                      <button
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => {
                          setBalanceDraft(String(settings.startingBalance));
                          setEditingBalance(true);
                        }}
                        className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2B2B34] px-3 py-1.5 text-xs font-mono font-bold"
                      >
                        EDIT
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          aria-label="Main balance"
                          value={balanceDraft}
                          onChange={(e) => setBalanceDraft(e.target.value)}
                          className="neo-input w-28 rounded-[4px] bg-white dark:bg-[#141418] px-2.5 py-1.5 text-xs font-mono font-bold"
                        />
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={handleSaveBalance}
                          className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-3 py-1.5 text-xs font-bold"
                        >
                          Save
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-sm font-bold mb-2">
                      Currency — {CURRENCY_META[settings.currency].name}
                    </p>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {CURRENCIES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => onUpdateSettings({ currency: code })}
                          className={`rounded-[4px] border-2 border-[#18181A] py-2.5 px-2 text-center transition-colors ${
                            settings.currency === code
                              ? 'bg-[#B9F27C] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                              : 'bg-[#FAF7F0] dark:bg-[#282831] text-[#18181A] dark:text-[#FAF7F0]'
                          }`}
                        >
                          <span className="block text-base font-mono font-extrabold">
                            {CURRENCY_META[code].symbol}
                          </span>
                          <span className="block text-[10px] font-mono opacity-75">{code}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </section>

                {/* Recurring Transactions Card */}
                <section className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Repeat className="w-4 h-4" />
                    <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
                      RECURRING TRANSACTIONS
                    </h2>
                  </div>

                  <form
                    onSubmit={handleAddRecurringRule}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-2"
                  >
                    <input
                      type="text"
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder="Rent, Spotify, SIP..."
                      aria-label="Recurring transaction title"
                      className="sm:col-span-5 neo-input rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-3 py-2 text-xs"
                    />
                    <input
                      type="number"
                      min={1}
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      placeholder="Amount"
                      aria-label="Recurring transaction amount"
                      className="sm:col-span-3 neo-input rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-3 py-2 text-xs font-mono"
                    />
                    <select
                      value={recType}
                      onChange={(e) => setRecType(e.target.value as TransactionType)}
                      aria-label="Recurring transaction type"
                      className="sm:col-span-2 neo-input rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-2 py-2 text-xs"
                    >
                      <option value="spend">Spend</option>
                      <option value="income">Income</option>
                      <option value="investment">Invest</option>
                      <option value="savings">Save</option>
                    </select>
                    <button
                      type="submit"
                      onPointerDown={spawnTapRipple}
                      className="sm:col-span-2 neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] py-2 text-xs font-bold"
                    >
                      Add
                    </button>
                  </form>

                  <ul className="space-y-2">
                    {recurringRules.map((rule) => (
                      <li
                        key={rule.id}
                        className="rounded-[4px] border-2 border-[#18181A]/15 dark:border-white/10 bg-[#FAF7F0] dark:bg-[#151519] p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate">{rule.title}</p>
                          <p className="text-xs font-mono opacity-65">
                            Day {rule.dayOfMonth} · {rule.type} ·{' '}
                            {formatCurrency(rule.amount, settings.currency, 0)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() =>
                              onAddTransaction({
                                type: rule.type,
                                amount: rule.amount,
                                description: rule.title,
                                category: rule.category,
                                date: toDateKey(new Date()),
                              })
                            }
                            className="px-2.5 py-1 rounded-[4px] border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] text-xs font-bold whitespace-nowrap"
                          >
                            Log now
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteRecurring(rule.id)}
                            aria-label={`Remove recurring rule ${rule.title}`}
                            className="w-8 h-8 rounded-[4px] hover:bg-[#FF94C2] hover:text-[#18181A] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Lime Square + FAB (Video Match) */}
      <div className="pointer-events-none absolute bottom-[76px] right-4 sm:right-8 z-30">
        <button
          type="button"
          onPointerDown={spawnTapRipple}
          onClick={() => setShowAddModal(true)}
          aria-label="Add transaction"
          className="pointer-events-auto neo-btn w-12 h-12 rounded-[4px] bg-[#B9F27C] text-[#18181A] flex items-center justify-center"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      {/* Dedicated Sharp Bottom Navigation Bar (Video Match — Zero Double Chrome) */}
      <nav
        aria-label="Wallet sections"
        role="tablist"
        className="shrink-0 z-20 border-t-2 border-[#18181A] dark:border-[#2C2C34] bg-[#FAF7F0] dark:bg-[#141418] px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1.5 max-w-2xl mx-auto">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'analytics', label: 'Analytics', icon: BarChart3 },
              { id: 'history', label: 'History', icon: Clock },
              { id: 'settings', label: 'Settings', icon: Settings },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onPointerDown={spawnTapRipple}
                onClick={() => switchSubTab(tab.id)}
                className={`tactile-tab min-h-[46px] rounded-[4px] px-2 py-1.5 flex flex-col items-center justify-center gap-0.5 text-[10px] sm:text-xs font-display font-bold whitespace-nowrap ${
                  active
                    ? 'bg-[#B9F27C] text-[#18181A] border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
                    : 'text-[#18181A]/75 dark:text-[#FAF7F0]/75 hover:text-[#18181A] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* ADD TRANSACTION MODAL */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-tx-title"
        >
          <div className="neo-card animate-sheet-pop w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-3">
              <h2 id="add-tx-title" className="text-xl font-display font-extrabold">
                Add transaction
              </h2>
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => setShowAddModal(false)}
                aria-label="Close transaction dialog"
                className="neo-btn w-10 h-10 rounded-[4px] bg-white dark:bg-[#2A2A32] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitTx} className="mt-2 space-y-4">
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'income', label: 'Income', icon: ArrowDownLeft },
                    { id: 'spend', label: 'Spend', icon: ArrowUpRight },
                    { id: 'investment', label: 'Invest', icon: TrendingUp },
                    { id: 'savings', label: 'Savings', icon: PiggyBank },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  const active = txType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={() => handleTypeChange(item.id)}
                      className={`rounded-[4px] border-2 border-[#18181A] py-3 px-2 flex flex-col items-center gap-1 text-xs font-bold transition-colors ${
                        active
                          ? 'bg-[#B9F27C] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                          : 'bg-white dark:bg-[#26262F] text-[#18181A] dark:text-[#FAF7F0]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-white dark:bg-[#121216] p-4 text-center">
                <label
                  htmlFor="tx-amount-input"
                  className="block text-[11px] font-mono tracking-[0.14em] font-bold opacity-70"
                >
                  AMOUNT
                </label>
                <div className="mt-2 flex items-center justify-center gap-2">
                  <span className="text-2xl font-mono font-bold opacity-75">
                    {CURRENCY_META[settings.currency].symbol}
                  </span>
                  <input
                    id="tx-amount-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={txAmount}
                    onChange={(e) => {
                      setTxAmount(e.target.value);
                      if (txError) setTxError('');
                    }}
                    placeholder="0.00"
                    className="w-40 bg-transparent text-center text-3xl font-mono font-extrabold tabular-nums focus:outline-none"
                    autoFocus
                  />
                </div>
                {txError && (
                  <p
                    role="alert"
                    className="mt-2 text-xs font-semibold text-[#C81E4B] dark:text-[#FF85A2]"
                  >
                    {txError}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="tx-desc-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    DESCRIPTION
                  </label>
                  <input
                    id="tx-desc-input"
                    type="text"
                    value={txDesc}
                    onChange={(e) => setTxDesc(e.target.value)}
                    placeholder="What is this for?"
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="tx-date-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    DATE
                  </label>
                  <input
                    id="tx-date-input"
                    type="date"
                    value={txDate}
                    onChange={(e) => setTxDate(e.target.value)}
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <span className="block text-[11px] font-mono font-bold opacity-70 mb-1.5">
                  CATEGORY
                </span>
                <div className="flex flex-wrap gap-2">
                  {availableCategories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setTxCategory(cat)}
                      className={`px-3 py-1.5 rounded-[4px] text-xs font-semibold border-2 border-[#18181A] whitespace-nowrap shrink-0 ${
                        txCategory === cat
                          ? 'bg-[#FCE166] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                          : 'bg-white dark:bg-[#26262F] text-[#18181A] dark:text-[#FAF7F0]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                  {!addingCat ? (
                    <button
                      type="button"
                      onClick={() => setAddingCat(true)}
                      className="px-3 py-1.5 rounded-[4px] text-xs font-bold border-2 border-[#18181A] bg-white dark:bg-[#26262F] whitespace-nowrap"
                    >
                      + New category
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder="Category"
                        className="neo-input h-8 w-28 rounded-[4px] bg-white dark:bg-[#141418] px-2 text-xs"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={handleAddCustomCategory}
                        className="h-8 px-2.5 rounded-[4px] border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] text-xs font-bold"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {txType === 'savings' && dreams.length > 0 && (
                <div className="rounded-[4px] border-2 border-[#18181A] dark:border-white/20 bg-[#FFF4F9] dark:bg-[#291C24] p-3 space-y-1.5">
                  <label
                    htmlFor="tx-dream-vault-select"
                    className="block text-[11px] font-mono font-bold opacity-80"
                  >
                    ★ LINK TO DREAM VAULT (OPTIONAL)
                  </label>
                  <select
                    id="tx-dream-vault-select"
                    value={txLinkedDreamId}
                    onChange={(e) => setTxLinkedDreamId(e.target.value)}
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2 text-xs font-semibold"
                  >
                    <option value="">General Savings (not linked)</option>
                    {dreams
                      .filter((d) => !d.done)
                      .map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.title} ({formatCurrency(d.targetCost, settings.currency, 0)})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <button
                type="submit"
                onPointerDown={spawnTapRipple}
                className="neo-btn w-full rounded-[4px] bg-[#B9F27C] text-[#18181A] py-3 text-sm font-display font-extrabold capitalize"
              >
                Add {txType}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
