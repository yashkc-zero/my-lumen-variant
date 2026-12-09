export type CoreTab = 'today' | 'calendar' | 'stats' | 'me';

export type SatelliteSpace = 'wallet' | 'dreams' | 'focus' | 'review';

export type AccentColor = 'mint' | 'lavender' | 'lime' | 'pink';

export type RepeatRule = 'None' | 'Daily' | 'Weekly' | 'Monthly' | 'Custom';

export interface PlannerTask {
  id: string;
  title: string;
  icon: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm (24h)
  endTime: string; // HH:mm (24h)
  durationMinutes: number;
  category: string;
  repeat: RepeatRule;
  alarmEnabled: boolean;
  completed: boolean;
  notes?: string;
  order: number;
}

export interface DailyHabit {
  id: string;
  title: string;
  icon: string;
  color: string;
  completedDates: string[]; // YYYY-MM-DD[]
  freezeDates: string[]; // YYYY-MM-DD[]
}

export interface DayTemplateBlock {
  title: string;
  icon: string;
  startTime: string;
  endTime: string;
  durationMinutes: number;
  category: string;
  alarmEnabled: boolean;
  notes?: string;
}

export interface DayTemplate {
  id: string;
  name: string;
  icon: string;
  color: string;
  blocks: DayTemplateBlock[];
}

export type TransactionType = 'income' | 'spend' | 'investment' | 'savings';

export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'JPY' | 'CAD' | 'AUD';

export interface WalletTransaction {
  id: string;
  type: TransactionType;
  amount: number;
  description: string;
  category: string;
  date: string; // YYYY-MM-DD
  linkedDreamId?: string;
}

export interface RecurringRule {
  id: string;
  title: string;
  type: TransactionType;
  amount: number;
  category: string;
  dayOfMonth: number;
}

export type DreamPriority = 'someday' | 'soon' | 'urgent';

export interface DreamItem {
  id: string;
  title: string;
  description?: string;
  category: 'Travel' | 'Adventure' | 'Food' | 'Culture' | 'Sports' | 'Learning' | 'Social' | 'Personal';
  deadline?: string; // YYYY-MM-DD
  targetCost: number;
  location?: string;
  latitude?: number;
  longitude?: number;
  photoDataUrl?: string;
  priority: DreamPriority;
  cardColor: string;
  done: boolean;
  nextStep?: string;
}

export interface FocusSessionRecord {
  id: string;
  label: string;
  mode: 'focus' | 'short-break' | 'long-break';
  durationMinutes: number;
  elapsedSeconds: number;
  completedAt: string; // YYYY-MM-DD
}

export interface WeeklyReviewRecord {
  id: string;
  weekStartKey: string; // YYYY-MM-DD
  weekEndKey: string; // YYYY-MM-DD
  intention: string;
  tasksCompleted: number;
  tasksTotal: number;
  focusMinutes: number;
  habitsHitPercent: number;
  moneySpent: number;
  dreamSaved: number;
  createdAt: string; // YYYY-MM-DD
}

export interface PlannerSettings {
  userName: string;
  theme: 'light' | 'dark';
  accent: AccentColor;
  currency: CurrencyCode;
  startingBalance: number;
  walletSetupComplete: boolean;
  monthlyBudget: number;
  dayStartHour: number;
  dayEndHour: number;
  streakDays: number;
  alarmSound: 'Morning Radiance' | 'Soft Chime' | 'Pulse Bell';
  weeklyIntention: string;
  customTaskCategories: string[];
  customWalletCategories: Record<TransactionType, string[]>;
}

export interface PlannerState {
  tasks: PlannerTask[];
  habits: DailyHabit[];
  templates: DayTemplate[];
  transactions: WalletTransaction[];
  recurringRules: RecurringRule[];
  dreams: DreamItem[];
  focusHistory: FocusSessionRecord[];
  weeklyReviews: WeeklyReviewRecord[];
  settings: PlannerSettings;
}
