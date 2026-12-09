import React, { useEffect } from 'react';
import { ArrowRight, CalendarCheck2, Clock, Cloud, Sparkles, Wallet, X } from 'lucide-react';
import type { CurrencyCode, SatelliteSpace } from '../types';
import { formatCurrency, formatTimerClock } from '../utils/plannerLogic';
import { spawnTapRipple } from '../utils/tapRipple';
import { PWAInstallButton } from './PWAControls';

interface SpacesMenuProps {
  isOpen: boolean;
  walletBalance: number;
  currency: CurrencyCode;
  budgetUsedPercent: number;
  activeDreamCount: number;
  totalDreamCount: number;
  timerRunning: boolean;
  timerRemainingSec: number;
  focusSessionCount: number;
  weeklyReviewCount: number;
  cloudEmail?: string | null;
  onClose: () => void;
  onOpenSpace: (space: SatelliteSpace) => void;
}

export const SpacesMenu: React.FC<SpacesMenuProps> = ({
  isOpen,
  walletBalance,
  currency,
  budgetUsedPercent,
  activeDreamCount,
  totalDreamCount,
  timerRunning,
  timerRemainingSec,
  focusSessionCount,
  weeklyReviewCount,
  cloudEmail,
  onClose,
  onOpenSpace,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLaunch = (space: SatelliteSpace) => {
    onClose();
    onOpenSpace(space);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-end bg-black/45 backdrop-blur-[1px] p-3 sm:p-5 pt-16 sm:pt-[68px]"
      role="dialog"
      aria-modal="true"
      aria-label="Lumen spaces menu"
      onClick={onClose}
    >
      <div
        className="animate-sheet-pop neo-card w-full max-w-sm rounded-[4px] bg-[#FAF7F0] dark:bg-[#19191E] p-4 space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-2 border-[#18181A]/15 dark:border-white/10 pb-2.5">
          <div>
            <p className="text-[10px] font-mono tracking-[0.16em] font-bold opacity-65">
              SPACES
            </p>
            <h2 className="text-base font-display font-extrabold">Jump to workspace</h2>
          </div>
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={onClose}
            aria-label="Close menu"
            className="neo-btn w-9 h-9 rounded-[4px] bg-white dark:bg-[#25252D] text-[#18181A] dark:text-[#FAF7F0] flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2.5">
          {/* Lumen Wallet Launcher */}
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => handleLaunch('wallet')}
            className="neo-btn w-full rounded-[4px] bg-[#B9F27C] text-[#18181A] p-3.5 text-left flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[4px] bg-[#FAF7F0] border-2 border-[#18181A] flex items-center justify-center shrink-0">
                <Wallet className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-extrabold leading-tight">Lumen Wallet</p>
                <p className="mt-0.5 text-xs font-mono font-bold opacity-80 truncate tabular-nums">
                  {formatCurrency(walletBalance, currency, 0)} · {budgetUsedPercent}% budget used
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          {/* Dream Jar Launcher */}
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => handleLaunch('dreams')}
            className="neo-btn w-full rounded-[4px] bg-[#FF94C2] text-[#18181A] p-3.5 text-left flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[4px] bg-[#FAF7F0] border-2 border-[#18181A] flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-extrabold leading-tight">Dream Jar</p>
                <p className="mt-0.5 text-xs font-mono font-bold opacity-80 truncate tabular-nums">
                  {activeDreamCount} to explore · {totalDreamCount} total
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          {/* Focus & Insights Launcher */}
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => handleLaunch('focus')}
            className="neo-btn w-full rounded-[4px] bg-[#80EFE6] text-[#18181A] p-3.5 text-left flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[4px] bg-[#FAF7F0] border-2 border-[#18181A] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-extrabold leading-tight">
                  Focus &amp; Insights
                </p>
                <p className="mt-0.5 text-xs font-mono font-bold opacity-80 truncate tabular-nums">
                  {timerRunning
                    ? `Active: ${formatTimerClock(timerRemainingSec)}`
                    : `${focusSessionCount} sessions saved`}
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>

          {/* Weekly Review Launcher */}
          <button
            type="button"
            onPointerDown={spawnTapRipple}
            onClick={() => handleLaunch('review')}
            className="neo-btn w-full rounded-[4px] bg-[#FCE166] text-[#18181A] p-3.5 text-left flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[4px] bg-[#FAF7F0] border-2 border-[#18181A] flex items-center justify-center shrink-0">
                <CalendarCheck2 className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-display font-extrabold leading-tight">Weekly Reset</p>
                <p className="mt-0.5 text-xs font-mono font-bold opacity-80 truncate tabular-nums">
                  Sunday review · {weeklyReviewCount} saved
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </button>
        </div>

        <div className="pt-2 border-t-2 border-[#18181A]/15 dark:border-white/10 flex items-center justify-between gap-2">
          <span className="text-[11px] font-mono opacity-70 truncate flex items-center gap-1.5">
            {cloudEmail ? (
              <>
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Synced · {cloudEmail}</span>
              </>
            ) : (
              'Saved on this device'
            )}
          </span>
          <PWAInstallButton compact />
        </div>
      </div>
    </div>
  );
};
