import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, BarChart3, Pause, Play, RotateCcw, Square } from 'lucide-react';
import type { FocusSessionRecord } from '../types';
import {
  computeFocusInsights,
  formatSecondsCompact,
  formatTimerClock,
} from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';

export type FocusMode = 'focus' | 'short-break' | 'long-break';

interface FocusViewProps {
  mode: FocusMode;
  sessionName: string;
  totalSeconds: number;
  remainingSeconds: number;
  isRunning: boolean;
  hasActiveSession: boolean;
  history: FocusSessionRecord[];
  onChangeMode: (mode: FocusMode) => void;
  onChangeSessionName: (name: string) => void;
  onSelectMinutes: (mins: number) => void;
  onStart: () => void;
  onPauseResume: () => void;
  onStop: () => void;
  onAddSeconds: (delta: number) => void;
  onRestart: () => void;
  onNewSession: () => void;
  onClose: () => void;
}

const MODE_PRESETS: Record<FocusMode, number[]> = {
  focus: [10, 25, 50],
  'short-break': [5, 10, 15],
  'long-break': [15, 20, 30],
};

export const FocusView: React.FC<FocusViewProps> = ({
  mode,
  sessionName,
  totalSeconds,
  remainingSeconds,
  isRunning,
  hasActiveSession,
  history,
  onChangeMode,
  onChangeSessionName,
  onSelectMinutes,
  onStart,
  onPauseResume,
  onStop,
  onAddSeconds,
  onRestart,
  onNewSession,
  onClose,
}) => {
  const [showInsights, setShowInsights] = useState(false);
  const [insightsRange, setInsightsRange] = useState<'today' | '7d' | '30d'>('7d');

  const insights = useMemo(
    () => computeFocusInsights(history, insightsRange, new Date()),
    [history, insightsRange]
  );

  const maxBarSec = Math.max(60, ...insights.dailyBars.map((b) => b.seconds));

  const elapsedSeconds = Math.max(0, totalSeconds - remainingSeconds);
  const percentComplete =
    totalSeconds > 0 ? Math.min(100, Math.round((elapsedSeconds / totalSeconds) * 100)) : 0;

  const finishTimeStr = useMemo(() => {
    const finish = new Date(Date.now() + remainingSeconds * 1000);
    return finish.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }, [remainingSeconds]);

  const modeLabel =
    mode === 'focus'
      ? 'Focus session'
      : mode === 'short-break'
        ? 'Short break'
        : 'Long break';

  // Generate 36 tick marks around the active countdown dial
  const ticks = Array.from({ length: 36 }).map((_, idx) => {
    const angleDeg = idx * 10 - 90;
    const rad = (angleDeg * Math.PI) / 180;
    const isMajor = idx % 3 === 0;
    const rOuter = 112;
    const rInner = isMajor ? 99 : 104;
    return {
      x1: 125 + rInner * Math.cos(rad),
      y1: 125 + rInner * Math.sin(rad),
      x2: 125 + rOuter * Math.cos(rad),
      y2: 125 + rOuter * Math.sin(rad),
      active: (idx / 36) * 100 <= percentComplete,
    };
  });

  const dotAngleRad = ((percentComplete / 100) * 360 - 90) * (Math.PI / 180);
  const dotX = 125 + 88 * Math.cos(dotAngleRad);
  const dotY = 125 + 88 * Math.sin(dotAngleRad);

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Dedicated Full-Bleed Aqua Top Bar */}
      <header className="shrink-0 border-b-2 border-[#18181A] bg-[#80EFE6] dark:bg-[#193335] text-[#18181A] dark:text-[#E6FFFD]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={showInsights ? () => setShowInsights(false) : onClose}
              aria-label={showInsights ? 'Back to focus timer' : 'Back to planner'}
              className="neo-btn w-10 h-10 rounded-[4px] bg-[#FAF7F0] dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0] flex items-center justify-center shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <p className="text-[11px] font-mono tracking-[0.14em] font-bold opacity-80">
                {showInsights ? 'YOUR TIME, IN PERSPECTIVE' : 'MAKE ROOM FOR YOURSELF'}
              </p>
              <h1 className="text-xl sm:text-2xl font-display font-extrabold leading-tight">
                {showInsights ? 'Focus insights' : 'Focus & recharge'}
              </h1>
            </div>
          </div>

          {!showInsights ? (
            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={() => setShowInsights(true)}
              className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0] px-3.5 py-2 min-h-[42px] flex items-center gap-2.5 text-left"
            >
              <span className="w-7 h-7 rounded-[4px] bg-[#B4A4FF] border-2 border-[#18181A] flex items-center justify-center text-[#18181A] shrink-0">
                <BarChart3 className="w-3.5 h-3.5" />
              </span>
              <span className="text-xs font-display font-extrabold whitespace-nowrap">
                Focus insights
              </span>
              <ArrowUpRight className="w-4 h-4 shrink-0" />
            </button>
          ) : (
            <span className="text-xs font-mono opacity-80 hidden sm:inline">
              Saved on this device
            </span>
          )}
        </div>
      </header>

      {/* Scrollable Workspace Content */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 pb-12">
          {showInsights ? (
            <div key="insights" className="space-y-6 animate-tab-right">
              <div>
                <p className="text-xs font-mono tracking-[0.14em] font-bold opacity-65">
                  SMALL SESSIONS. REAL PROGRESS.
                </p>
                <h2 className="mt-1 text-2xl font-display font-extrabold">Your focus story</h2>
              </div>

              {/* 3 Stat Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="neo-card-sm rounded-[4px] bg-[#B4A4FF] dark:bg-[#2B2447] p-4 text-[#18181A] dark:text-[#F1EEFF]">
                  <p className="text-3xl font-mono font-extrabold tabular-nums">
                    {formatSecondsCompact(insights.focusSeconds)}
                  </p>
                  <p className="mt-1 text-xs font-semibold opacity-80">Focus time</p>
                </div>
                <div className="neo-card-sm rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-4 text-[#18181A] dark:text-[#EFFCE0]">
                  <p className="text-3xl font-mono font-extrabold tabular-nums">
                    {insights.sessionCount}
                  </p>
                  <p className="mt-1 text-xs font-semibold opacity-80">Focus sessions</p>
                </div>
                <div className="neo-card-sm rounded-[4px] bg-[#FCE166] dark:bg-[#2B2718] p-4 text-[#18181A] dark:text-[#FAF7F0]">
                  <p className="text-3xl font-mono font-extrabold tabular-nums">
                    {formatSecondsCompact(insights.breakSeconds)}
                  </p>
                  <p className="mt-1 text-xs font-semibold opacity-80">Recharge breaks</p>
                </div>
              </div>

              {/* Range Switcher */}
              <div className="grid grid-cols-3 gap-2 max-w-md">
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: '7d', label: '7 days' },
                    { id: '30d', label: '30 days' },
                  ] as const
                ).map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={() => setInsightsRange(r.id)}
                    className={`neo-btn rounded-[4px] py-2.5 text-xs font-display font-bold ${
                      insightsRange === r.id
                        ? 'bg-[#80EFE6] text-[#18181A]'
                        : 'bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0]'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>

              {/* Time Well Spent Chart */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <section className="lg:col-span-7 neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-mono tracking-[0.14em] font-bold opacity-75">
                      TIME WELL SPENT
                    </h3>
                    <span className="text-sm font-mono font-bold tabular-nums">
                      {formatSecondsCompact(insights.focusSeconds)} focused
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-2 items-end h-40">
                    {insights.dailyBars.map((bar) => {
                      const pct =
                        bar.seconds > 0
                          ? Math.max(12, Math.round((bar.seconds / maxBarSec) * 100))
                          : 0;
                      return (
                        <div
                          key={bar.dateKey}
                          className="flex flex-col items-center gap-2 h-full justify-end"
                        >
                          <div
                            className={`w-full h-32 rounded-[4px] border-2 flex items-end overflow-hidden ${
                              bar.isToday
                                ? 'border-[#80EFE6] bg-[#18181A]/5 dark:bg-white/5'
                                : 'border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#17171A]'
                            }`}
                          >
                            {pct > 0 && (
                              <div
                                className="w-full bg-[#80EFE6] border-t-2 border-[#18181A]"
                                style={{ height: `${pct}%` }}
                              />
                            )}
                          </div>
                          <span
                            className={`w-full text-center py-1 rounded-[4px] text-xs font-mono font-bold ${
                              bar.isToday ? 'bg-[#80EFE6] text-[#18181A]' : 'opacity-70'
                            }`}
                          >
                            {bar.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-3 border-t border-[#18181A]/15 dark:border-white/15 space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-[2px] bg-[#80EFE6] border border-[#18181A]" />
                        Focus
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatSecondsCompact(insights.focusSeconds)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2">
                        <span className="w-3 h-3 rounded-[2px] bg-[#B4A4FF] border border-[#18181A]" />
                        Breaks
                      </span>
                      <span className="font-mono font-bold tabular-nums">
                        {formatSecondsCompact(insights.breakSeconds)}
                      </span>
                    </div>
                  </div>
                </section>

                <section className="lg:col-span-5 neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-display font-extrabold">Saved sessions</h3>
                    <span className="text-xs font-mono opacity-65">{history.length} total</span>
                  </div>
                  {history.length === 0 ? (
                    <p className="py-8 text-center text-sm opacity-65">
                      Your next focus session starts the story.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {history.slice(0, 8).map((item) => (
                        <li
                          key={item.id}
                          className="rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/12 bg-[#FAF7F0] dark:bg-[#151519] p-3 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-bold truncate">{item.label}</p>
                            <p className="text-xs font-mono opacity-65">
                              {item.mode} · {item.completedAt}
                            </p>
                          </div>
                          <span className="text-xs font-mono font-extrabold tabular-nums shrink-0">
                            {formatSecondsCompact(item.elapsedSeconds)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            </div>
          ) : (
            <div key="timer" className="max-w-xl mx-auto animate-tab-left">
              {!hasActiveSession ? (
                <section className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 sm:p-7 space-y-5">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-[4px] bg-[#FCE166] border-2 border-[#18181A] shadow-[3px_3px_0px_#18181A] -rotate-2 flex items-center justify-center text-xl shrink-0">
                      ✦
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-display font-extrabold">
                        One thing. Your full attention.
                      </h2>
                      <p className="text-xs sm:text-sm opacity-70">
                        Make a little space. Every session counts.
                      </p>
                    </div>
                  </div>

                  {/* Mode Segmented Buttons */}
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'focus', label: 'Focus' },
                        { id: 'short-break', label: 'Short break' },
                        { id: 'long-break', label: 'Long break' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => onChangeMode(m.id)}
                        className={`neo-btn rounded-[4px] py-2.5 text-xs font-display font-bold whitespace-nowrap ${
                          mode === m.id
                            ? 'bg-[#80EFE6] text-[#18181A]'
                            : 'bg-[#FAF7F0] dark:bg-[#2A2A33] text-[#18181A] dark:text-[#FAF7F0]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Session Name */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label
                        htmlFor="focus-session-name"
                        className="text-[11px] font-mono font-bold opacity-70"
                      >
                        SESSION NAME
                      </label>
                      <span className="text-[11px] opacity-55">optional</span>
                    </div>
                    <input
                      id="focus-session-name"
                      type="text"
                      value={sessionName}
                      onChange={(e) => onChangeSessionName(e.target.value)}
                      placeholder="What are you working on?"
                      className="neo-input w-full rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-3.5 py-2.5 text-sm"
                    />
                  </div>

                  {/* Big Aqua Duration Box */}
                  <div className="neo-card-sm rounded-[4px] bg-[#80EFE6] p-5 text-center text-[#18181A]">
                    <p className="text-[11px] font-mono tracking-[0.16em] font-bold">DURATION</p>
                    <div className="my-2 mx-auto max-w-[220px] rounded-[4px] border-2 border-[#18181A] py-3">
                      <span className="text-5xl font-mono font-extrabold tabular-nums">
                        {Math.round(totalSeconds / 60)}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono tracking-[0.16em] font-bold">MINUTES</p>
                  </div>

                  {/* Duration Presets */}
                  <div className="grid grid-cols-3 gap-2">
                    {MODE_PRESETS[mode].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => onSelectMinutes(mins)}
                        className={`neo-btn rounded-[4px] py-2.5 text-xs font-mono font-bold ${
                          Math.round(totalSeconds / 60) === mins
                            ? 'bg-[#80EFE6] text-[#18181A]'
                            : 'bg-[#FAF7F0] dark:bg-[#2A2A33] text-[#18181A] dark:text-[#FAF7F0]'
                        }`}
                      >
                        {mins} min
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={onStart}
                    className="neo-btn w-full rounded-[4px] bg-[#FCE166] text-[#18181A] py-3.5 text-sm font-display font-extrabold"
                  >
                    Start{' '}
                    {mode === 'focus'
                      ? 'focus session'
                      : mode === 'short-break'
                        ? 'short break'
                        : 'long break'}
                  </button>
                </section>
              ) : (
                <section className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-6 sm:p-8 text-center space-y-5">
                  <p className="text-xs font-mono tracking-[0.16em] font-bold opacity-80">
                    {isRunning ? 'IN THE ZONE' : 'PAUSED'}
                  </p>

                  {/* Radial Tick Countdown Dial */}
                  <div className="relative w-60 h-60 mx-auto">
                    <svg viewBox="0 0 250 250" className="w-full h-full">
                      <circle
                        cx="125"
                        cy="125"
                        r="96"
                        className="fill-[#FAF7F0] dark:fill-[#16161B] stroke-[#18181A] dark:stroke-white/20"
                        strokeWidth="2.5"
                      />
                      {ticks.map((t, idx) => (
                        <line
                          key={idx}
                          x1={t.x1}
                          y1={t.y1}
                          x2={t.x2}
                          y2={t.y2}
                          stroke={t.active ? '#80EFE6' : 'currentColor'}
                          strokeOpacity={t.active ? 1 : 0.35}
                          strokeWidth={idx % 3 === 0 ? 2.5 : 1.5}
                          strokeLinecap="round"
                        />
                      ))}
                      <circle
                        cx={dotX}
                        cy={dotY}
                        r="6"
                        fill="#80EFE6"
                        stroke="#18181A"
                        strokeWidth="2"
                      />
                    </svg>

                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <span className="text-[10px] font-mono tracking-[0.16em] opacity-70 font-bold">
                        {mode === 'focus' ? 'STAY PRESENT' : 'BREATHE & RESET'}
                      </span>
                      <span
                        className="mt-1 text-4xl font-mono font-extrabold tabular-nums"
                        data-testid="active-timer-clock"
                      >
                        {formatTimerClock(remainingSeconds)}
                      </span>
                      <span className="mt-1 text-xs opacity-70 font-mono tabular-nums">
                        {percentComplete}% of this session
                      </span>
                    </div>
                  </div>

                  <div>
                    <h2 className="text-xl font-display font-extrabold">
                      {sessionName.trim() || `${Math.round(totalSeconds / 60)} min ${modeLabel}`}
                    </h2>
                    <p className="mt-1 text-xs font-mono opacity-70">Finishes at {finishTimeStr}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={onPauseResume}
                      className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] py-3 text-sm font-display font-extrabold flex items-center justify-center gap-2"
                    >
                      {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                      {isRunning ? 'Pause' : 'Resume'}
                    </button>
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={onStop}
                      className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] text-[#C81E4B] dark:text-[#FF85A2] py-3 text-sm font-display font-extrabold flex items-center justify-center gap-2"
                    >
                      <Square className="w-4 h-4" />
                      Stop
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={() => onAddSeconds(60)}
                      className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] py-2.5 text-xs font-mono font-bold"
                    >
                      +1 min
                    </button>
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={() => onAddSeconds(300)}
                      className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] py-2.5 text-xs font-mono font-bold"
                    >
                      +5 min
                    </button>
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={onRestart}
                      className="neo-btn rounded-[4px] bg-[#FAF7F0] dark:bg-[#2A2A33] py-2.5 text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Restart
                    </button>
                  </div>

                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={onNewSession}
                    className="neo-btn rounded-[4px] bg-white dark:bg-[#2A2A33] px-5 py-2.5 text-xs font-display font-bold underline underline-offset-4"
                  >
                    + New session
                  </button>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
