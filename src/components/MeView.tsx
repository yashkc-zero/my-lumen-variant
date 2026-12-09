import React, { useState } from 'react';
import {
  Bell,
  CalendarCheck2,
  Check,
  Clock,
  Cloud,
  CloudOff,
  Copy,
  Download,
  LogOut,
  Moon,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { AccentColor, PlannerSettings, PlannerState, SatelliteSpace } from '../types';
import type { CloudErrorDetail, CloudSyncStatus } from '../services/cloudSync';
import {
  computeWalletTotals,
  formatCurrency,
  formatTimerClock,
} from '../utils/plannerLogic';
import { downloadTextFile } from '../utils/exportPlanner';
import { spawnTapRipple } from '../utils/tapRipple';
import { PWAInstallButton } from './PWAControls';

export interface CloudUserInfo {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

interface MeViewProps {
  state: PlannerState;
  todayKey: string;
  timerRunning: boolean;
  timerRemainingSec: number;
  cloudUser: CloudUserInfo | null;
  cloudStatus: CloudSyncStatus;
  cloudError: CloudErrorDetail | null;
  onSignInGoogle: () => void;
  onSignOutGoogle: () => void;
  onUpdateSettings: (patch: Partial<PlannerSettings>) => void;
  onStartFresh: () => void;
  onLoadDemoData: () => void;
  onOpenSpace: (space: SatelliteSpace) => void;
}

const ACCENTS: { id: AccentColor; label: string; hex: string }[] = [
  { id: 'mint', label: 'Mint', hex: '#80EFE6' },
  { id: 'lavender', label: 'Lavender', hex: '#B4A4FF' },
  { id: 'lime', label: 'Lime', hex: '#B9F27C' },
  { id: 'pink', label: 'Pink', hex: '#FF94C2' },
];

const ALARM_SOUNDS: PlannerSettings['alarmSound'][] = [
  'Morning Radiance',
  'Soft Chime',
  'Pulse Bell',
];

function playPreviewChime(sound: PlannerSettings['alarmSound']) {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes =
      sound === 'Morning Radiance'
        ? [523.25, 659.25, 783.99]
        : sound === 'Soft Chime'
          ? [440, 554.37]
          : [587.33, 880];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, ctx.currentTime + i * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.14 + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.14);
      osc.stop(ctx.currentTime + i * 0.14 + 0.36);
    });
  } catch {
    // Audio playback blocked or unavailable
  }
}

export const MeView: React.FC<MeViewProps> = ({
  state,
  todayKey,
  timerRunning,
  timerRemainingSec,
  cloudUser,
  cloudStatus,
  cloudError,
  onSignInGoogle,
  onSignOutGoogle,
  onUpdateSettings,
  onStartFresh,
  onLoadDemoData,
  onOpenSpace,
}) => {
  const { settings } = state;
  const [showTour, setShowTour] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [copiedDomain, setCopiedDomain] = useState(false);

  const walletTotals = computeWalletTotals(
    settings.startingBalance,
    state.transactions,
    settings.monthlyBudget
  );

  const tourSlides = [
    {
      title: '1. Calm daily schedule',
      body: 'Today keeps just your 24-hour local clock and schedule blocks so you can focus without dashboard clutter.',
    },
    {
      title: '2. Spaces in the top menu',
      body: 'Tap the menu icon in the top bar to slide smoothly into Lumen Wallet or Dream Jar, or tap the clock icon for Focus.',
    },
    {
      title: '3. Private & offline-ready',
      body: 'All tasks, transactions, dreams, and focus history stay locally on your device. Install Lumen to your home screen anytime.',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono tracking-[0.14em] font-bold opacity-65">ME &amp; SETTINGS</p>
          <h1 className="mt-1 text-3xl font-display font-extrabold tracking-tight">
            Personalize Lumen
          </h1>
        </div>
        <PWAInstallButton />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Profile & Workspaces */}
        <div className="lg:col-span-6 space-y-6">
          <section className="neo-card rounded-[4px] bg-white dark:bg-[#1C1C22] p-5 space-y-4">
            <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
              PROFILE &amp; SCHEDULE
            </h2>

            <div>
              <label htmlFor="user-name-input" className="block text-sm font-bold mb-1.5">
                Display name
              </label>
              <input
                id="user-name-input"
                type="text"
                value={settings.userName}
                onChange={(e) => onUpdateSettings({ userName: e.target.value })}
                className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#121216] px-3.5 py-2.5 text-sm font-medium"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="day-start-select"
                  className="block text-xs font-mono font-bold opacity-70 mb-1"
                >
                  DAY CYCLE START
                </label>
                <select
                  id="day-start-select"
                  value={settings.dayStartHour}
                  onChange={(e) => onUpdateSettings({ dayStartHour: Number(e.target.value) })}
                  className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#121216] px-3 py-2 text-sm font-mono"
                >
                  {[5, 6, 7, 8, 9, 10].map((hr) => (
                    <option key={hr} value={hr}>
                      {hr}:00 AM
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="day-end-select"
                  className="block text-xs font-mono font-bold opacity-70 mb-1"
                >
                  DAY CYCLE END
                </label>
                <select
                  id="day-end-select"
                  value={settings.dayEndHour}
                  onChange={(e) => onUpdateSettings({ dayEndHour: Number(e.target.value) })}
                  className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#121216] px-3 py-2 text-sm font-mono"
                >
                  {[18, 19, 20, 21, 22, 23].map((hr) => (
                    <option key={hr} value={hr}>
                      {hr - 12}:00 PM
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="pt-3 border-t-2 border-[#18181A]/10 dark:border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Bell className="w-4 h-4" />
                <div>
                  <p className="text-sm font-bold">Alarm sound</p>
                  <select
                    aria-label="Alarm sound"
                    value={settings.alarmSound}
                    onChange={(e) =>
                      onUpdateSettings({
                        alarmSound: e.target.value as PlannerSettings['alarmSound'],
                      })
                    }
                    className="mt-0.5 text-xs bg-transparent font-mono opacity-80 focus:outline-none"
                  >
                    {ALARM_SOUNDS.map((s) => (
                      <option key={s} value={s} className="text-[#18181A]">
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => playPreviewChime(settings.alarmSound)}
                className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-3 py-1.5 text-xs font-bold"
              >
                Preview
              </button>
            </div>
          </section>

          {/* Workspaces & Guide */}
          <section className="neo-card rounded-[4px] bg-white dark:bg-[#1C1C22] divide-y-2 divide-[#18181A]/10 dark:divide-white/10 overflow-hidden">
            <div className="px-5 py-3 bg-[#FAF7F0] dark:bg-[#17171C]">
              <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
                SPACES &amp; GUIDE
              </h2>
            </div>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => onOpenSpace('wallet')}
              className="tactile-tab w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#25252D] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[4px] bg-[#B9F27C] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                  <Wallet className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">Lumen Wallet</p>
                  <p className="text-xs font-mono opacity-70 tabular-nums">
                    {formatCurrency(walletTotals.monthSpent, settings.currency, 0)} /{' '}
                    {formatCurrency(settings.monthlyBudget, settings.currency, 0)} this month
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold opacity-60">&rarr;</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => onOpenSpace('dreams')}
              className="tactile-tab w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#25252D] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[4px] bg-[#FF94C2] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                  <Sparkles className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">Dream Jar</p>
                  <p className="text-xs opacity-65">{state.dreams.length} adventures saved</p>
                </div>
              </div>
              <span className="text-sm font-bold opacity-60">&rarr;</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => onOpenSpace('focus')}
              className="tactile-tab w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#25252D] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[4px] bg-[#80EFE6] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                  <Clock className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">Focus &amp; Insights</p>
                  <p className="text-xs font-mono opacity-70 tabular-nums">
                    {timerRunning
                      ? `Running: ${formatTimerClock(timerRemainingSec)}`
                      : `${state.focusHistory.length} sessions logged`}
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold opacity-60">&rarr;</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => onOpenSpace('review')}
              className="tactile-tab w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#25252D] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[4px] bg-[#FCE166] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                  <CalendarCheck2 className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">Weekly Reset</p>
                  <p className="text-xs font-mono opacity-70 tabular-nums">
                    {state.weeklyReviews.length} weekly reviews saved
                  </p>
                </div>
              </div>
              <span className="text-sm font-bold opacity-60">&rarr;</span>
            </button>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => {
                setTourStep(0);
                setShowTour(true);
              }}
              className="tactile-tab w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#25252D] transition-colors"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] border-2 border-[#18181A]/25 flex items-center justify-center">
                  <Play className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-sm font-bold">Quick app tour</p>
                  <p className="text-xs opacity-65">See where everything lives · 3 quick slides</p>
                </div>
              </div>
              <span className="text-sm font-bold opacity-60">&rarr;</span>
            </button>
          </section>
        </div>

        {/* Right Column: Appearance & Device Data */}
        <div className="lg:col-span-6 space-y-6">
          <section className="neo-card rounded-[4px] bg-white dark:bg-[#1C1C22] p-5 space-y-5">
            <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">APPEARANCE</h2>

            <div className="flex items-center justify-between gap-3 pb-4 border-b-2 border-[#18181A]/10 dark:border-white/10">
              <div className="flex items-center gap-3">
                {settings.theme === 'dark' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
                <div>
                  <p className="text-sm font-bold">Theme mode</p>
                  <p className="text-xs opacity-65 capitalize">{settings.theme} mode</p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.theme === 'dark'}
                aria-label="Toggle dark mode"
                onPointerDown={spawnTapRipple}
                onClick={() =>
                  onUpdateSettings({
                    theme: settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                className={`neo-btn w-16 h-9 rounded-[4px] p-1 flex items-center bg-[#B4A4FF] ${
                  settings.theme === 'dark' ? 'justify-end' : 'justify-start'
                }`}
              >
                <span className="w-6 h-6 rounded-[2px] bg-[#FCE166] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                  {settings.theme === 'dark' ? (
                    <Moon className="w-3.5 h-3.5" />
                  ) : (
                    <Sun className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold">Accent color</p>
                <p className="text-xs opacity-65 capitalize">{settings.accent}</p>
              </div>
              <div className="flex items-center gap-2.5">
                {ACCENTS.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onUpdateSettings({ accent: acc.id })}
                    aria-label={`Set accent color ${acc.label}`}
                    aria-pressed={settings.accent === acc.id}
                    className={`w-9 h-9 rounded-full border-2 transition-transform ${
                      settings.accent === acc.id
                        ? 'border-[#18181A] dark:border-white scale-110 ring-2 ring-offset-2 ring-[#18181A] dark:ring-white'
                        : 'border-[#18181A]/40'
                    }`}
                    style={{ backgroundColor: acc.hex }}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Live Firebase Cloud Sync Card */}
          <section className="neo-card rounded-[4px] bg-white dark:bg-[#1C1C22] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {cloudUser ? (
                  <Cloud className="w-4 h-4 text-[#0E8F85] dark:text-[#80EFE6]" />
                ) : (
                  <CloudOff className="w-4 h-4 opacity-60" />
                )}
                <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-75">
                  LIVE CLOUD SYNC (FREE TIER)
                </h2>
              </div>
              {cloudUser && (
                <span className="rounded-[4px] border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] px-2 py-0.5 text-[10px] font-mono font-extrabold uppercase">
                  {cloudStatus === 'syncing' ? 'Syncing…' : 'Live'}
                </span>
              )}
            </div>

            {cloudUser ? (
              <div className="space-y-3">
                <div className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#141418] p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {cloudUser.photoURL ? (
                      <img
                        src={cloudUser.photoURL}
                        alt={cloudUser.displayName ?? 'Google account'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-[4px] border-2 border-[#18181A] shrink-0"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-[4px] border-2 border-[#18181A] bg-[#80EFE6] text-[#18181A] flex items-center justify-center font-display font-extrabold text-sm shrink-0">
                        {(cloudUser.displayName ?? cloudUser.email ?? 'U').slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">
                        {cloudUser.displayName || 'Personal Account'}
                      </p>
                      <p className="text-xs font-mono opacity-70 truncate">
                        {cloudUser.email}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={onSignOutGoogle}
                    className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] px-3 py-1.5 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign out
                  </button>
                </div>
                <p className="text-xs opacity-70">
                  Tasks, habits, templates, wallet entries, dreams, and weekly reviews sync automatically between your phone and laptop.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs opacity-75 leading-relaxed">
                  Sign in with your Google account to sync your personal planner live across phone &amp; laptop on Firebase&apos;s free Spark tier. Everything also works 100% offline without signing in.
                </p>
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={onSignInGoogle}
                  disabled={cloudStatus === 'connecting'}
                  className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-4 py-2.5 text-xs font-display font-extrabold flex items-center gap-2 disabled:opacity-60"
                >
                  <Cloud className="w-4 h-4" />
                  {cloudStatus === 'connecting' ? 'Connecting…' : 'Connect Google Cloud Sync'}
                </button>
              </div>
            )}

            {cloudError && (
              <div
                role="alert"
                className="rounded-[4px] border-2 border-[#C81E4B] bg-[#FFF1F4] dark:bg-[#2A151B] p-3 space-y-2 text-xs text-[#9F1239] dark:text-[#FF9EB5]"
              >
                <p className="font-semibold leading-relaxed">{cloudError.message}</p>
                {cloudError.domainToAuthorize && (
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    <code className="rounded-[3px] border border-[#18181A]/25 bg-white dark:bg-[#141418] px-2 py-1 text-[11px] font-mono text-[#18181A] dark:text-[#FAF7F0] break-all">
                      {cloudError.domainToAuthorize}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(cloudError.domainToAuthorize ?? '');
                        setCopiedDomain(true);
                        window.setTimeout(() => setCopiedDomain(false), 2000);
                      }}
                      className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-2.5 py-1 text-[11px] font-display font-bold inline-flex items-center gap-1"
                    >
                      {copiedDomain ? (
                        <>
                          <Check className="w-3 h-3" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          Copy domain
                        </>
                      )}
                    </button>
                  </div>
                )}
                {cloudError.code && (
                  <p className="text-[10px] font-mono opacity-75">Error code: {cloudError.code}</p>
                )}
              </div>
            )}
          </section>

          <section className="neo-card rounded-[4px] bg-white dark:bg-[#1C1C22] p-5 space-y-3">
            <h2 className="text-xs font-mono tracking-[0.14em] font-bold opacity-70">
              DEVICE DATA &amp; RESET
            </h2>
            <p className="text-xs opacity-75">
              Export a full JSON backup anytime, wipe everything to start completely empty, or load demo data.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() =>
                  downloadTextFile(
                    `lumen-backup-${todayKey}.json`,
                    JSON.stringify(state, null, 2),
                    'application/json'
                  )
                }
                className="neo-btn rounded-[4px] bg-[#8FE3F9] text-[#18181A] px-3.5 py-2 text-xs font-display font-bold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Backup JSON
              </button>

              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={onStartFresh}
                data-testid="start-fresh-btn"
                className="neo-btn rounded-[4px] bg-[#FF94C2] text-[#18181A] px-3.5 py-2 text-xs font-display font-extrabold flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Start fresh (empty)
              </button>

              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={onLoadDemoData}
                className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] px-3.5 py-2 text-xs font-display font-bold flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Load demo data
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* QUICK APP TOUR MODAL */}
      {showTour && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-[1px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-modal-title"
        >
          <div className="animate-sheet-pop neo-card w-full max-w-md rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold opacity-65">
                QUICK TOUR · {tourStep + 1} / {tourSlides.length}
              </span>
              <button
                type="button"
                onClick={() => setShowTour(false)}
                aria-label="Close app tour"
                className="w-8 h-8 rounded-[4px] hover:bg-black/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <h2 id="tour-modal-title" className="text-xl font-display font-extrabold">
              {tourSlides[tourStep].title}
            </h2>
            <p className="text-sm leading-relaxed opacity-85">{tourSlides[tourStep].body}</p>
            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                disabled={tourStep === 0}
                onClick={() => setTourStep((s) => Math.max(0, s - 1))}
                className="neo-btn rounded-[4px] bg-white dark:bg-[#2A2A33] px-4 py-2 text-xs font-bold disabled:opacity-40"
              >
                Back
              </button>
              {tourStep < tourSlides.length - 1 ? (
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setTourStep((s) => s + 1)}
                  className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2 text-xs font-display font-bold"
                >
                  Next &rarr;
                </button>
              ) : (
                <button
                  type="button"
                  onPointerDown={spawnTapRipple}
                  onClick={() => setShowTour(false)}
                  className="neo-btn rounded-[4px] bg-[#B9F27C] text-[#18181A] px-4 py-2 text-xs font-display font-bold"
                >
                  Start planning
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
