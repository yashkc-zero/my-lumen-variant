import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  Compass,
  Download,
  Flag,
  Flame,
  Home,
  MapPin,
  Pencil,
  PiggyBank,
  Plus,
  RotateCcw,
  Settings,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { CurrencyCode, DreamItem, DreamPriority, WalletTransaction } from '../types';
import {
  computeDreamStats,
  computeDreamVaultProgress,
  filterDreams,
  formatCurrency,
  projectLatLngToSvg,
  type DreamFilter,
} from '../utils/plannerLogic';
import type { PostcardPayload } from '../utils/postcardCanvas';
import { downloadTextFile } from '../utils/exportPlanner';
import { spawnTapRipple } from '../utils/tapRipple';

interface DreamsViewProps {
  dreams: DreamItem[];
  transactions: WalletTransaction[];
  currency: CurrencyCode;
  userName: string;
  onAddDream: (dream: Omit<DreamItem, 'id'>) => void;
  onUpdateDream: (id: string, patch: Partial<DreamItem>) => void;
  onDeleteDream: (id: string) => void;
  onClearAllDreams: () => void;
  onFundDream: (dreamId: string, amount: number) => void;
  onOpenPostcard: (payload: PostcardPayload) => void;
  onClose: () => void;
}

type DreamTab = 'home' | 'map' | 'journey' | 'settings';
const DREAM_TAB_ORDER: DreamTab[] = ['home', 'map', 'journey', 'settings'];

const DREAM_CATEGORIES: DreamItem['category'][] = [
  'Travel',
  'Adventure',
  'Food',
  'Culture',
  'Sports',
  'Learning',
  'Social',
  'Personal',
];

const CARD_SWATCHES = [
  '#FF94C2', '#B4A4FF', '#80EFE6', '#FCE166', '#FFBA92', '#8FE3F9', '#FF8A8A', '#F9A8D4',
  '#B9F27C', '#FCD34D', '#A5B4FC', '#FDA4AF', '#5EEAD4', '#C4B5FD', '#7DD3FC', '#86EFAC',
];

const CITY_PRESETS = [
  { name: 'Kyoto, Japan', lat: 35.0116, lng: 135.7681 },
  { name: 'Reykjavik, Iceland', lat: 64.1466, lng: -21.9426 },
  { name: 'Paris, France', lat: 48.8566, lng: 2.3522 },
  { name: 'New York, USA', lat: 40.7128, lng: -74.006 },
  { name: 'Mumbai, India', lat: 19.076, lng: 72.8777 },
  { name: 'Sydney, Australia', lat: -33.8688, lng: 151.2093 },
];

const CONFETTI_COLORS = ['#FF94C2', '#FCE166', '#80EFE6', '#B9F27C', '#B4A4FF', '#FFBA92'];

export const DreamsView: React.FC<DreamsViewProps> = ({
  dreams,
  transactions,
  currency,
  userName,
  onAddDream,
  onUpdateDream,
  onDeleteDream,
  onClearAllDreams,
  onFundDream,
  onOpenPostcard,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<DreamTab>('home');
  const [tabDir, setTabDir] = useState<'right' | 'left'>('right');
  const [filter, setFilter] = useState<DreamFilter>('all');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastShareDream, setToastShareDream] = useState<DreamItem | null>(null);
  const [fundingDreamId, setFundingDreamId] = useState<string | null>(null);
  const [fundAmountDraft, setFundAmountDraft] = useState('');
  const [selectedMapDreamId, setSelectedMapDreamId] = useState<string | null>(null);
  const [stepDrafts, setStepDrafts] = useState<Record<string, string>>({});
  const [confirmClear, setConfirmClear] = useState(false);

  // Modal fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<DreamItem['category']>('Travel');
  const [deadline, setDeadline] = useState('');
  const [targetCost, setTargetCost] = useState('');
  const [location, setLocation] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [priority, setPriority] = useState<DreamPriority>('someday');
  const [cardColor, setCardColor] = useState(CARD_SWATCHES[0]);
  const [formError, setFormError] = useState('');

  const switchSubTab = (next: DreamTab) => {
    if (next === subTab) return;
    const prevIdx = DREAM_TAB_ORDER.indexOf(subTab);
    const nextIdx = DREAM_TAB_ORDER.indexOf(next);
    setTabDir(nextIdx >= prevIdx ? 'right' : 'left');
    setSubTab(next);
  };

  const stats = useMemo(() => computeDreamStats(dreams, transactions), [dreams, transactions]);
  const vaultSummary = useMemo(
    () => computeDreamVaultProgress(dreams, transactions),
    [dreams, transactions]
  );
  const filteredDreams = useMemo(() => filterDreams(dreams, filter), [dreams, filter]);
  const geoDreams = useMemo(
    () =>
      dreams.filter((d) => typeof d.latitude === 'number' && typeof d.longitude === 'number'),
    [dreams]
  );

  const selectedMapDream =
    geoDreams.find((d) => d.id === selectedMapDreamId) ?? geoDreams[0] ?? null;

  const activeSpotlightDream = dreams.find((d) => !d.done) ?? null;

  const openNewModal = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setCategory('Travel');
    setDeadline('');
    setTargetCost('');
    setLocation('');
    setLatitude('');
    setLongitude('');
    setPhotoDataUrl(undefined);
    setPriority('someday');
    setCardColor(CARD_SWATCHES[0]);
    setFormError('');
    setShowModal(true);
  };

  const openEditModal = (dream: DreamItem) => {
    setEditingId(dream.id);
    setTitle(dream.title);
    setDescription(dream.description ?? '');
    setCategory(dream.category);
    setDeadline(dream.deadline ?? '');
    setTargetCost(dream.targetCost > 0 ? String(dream.targetCost) : '');
    setLocation(dream.location ?? '');
    setLatitude(dream.latitude !== undefined ? String(dream.latitude) : '');
    setLongitude(dream.longitude !== undefined ? String(dream.longitude) : '');
    setPhotoDataUrl(dream.photoDataUrl);
    setPriority(dream.priority);
    setCardColor(dream.cardColor);
    setFormError('');
    setShowModal(true);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (file.size > 1_500_000) {
      setFormError('Please select an image smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string' && reader.result.startsWith('data:image/')) {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Give your dream a title.');
      return;
    }
    const latNum = latitude.trim() !== '' ? Number(latitude) : undefined;
    const lngNum = longitude.trim() !== '' ? Number(longitude) : undefined;

    const payload: Omit<DreamItem, 'id'> = {
      title: title.trim(),
      description: description.trim() || undefined,
      category,
      deadline: deadline || undefined,
      targetCost: Math.max(0, Number(targetCost) || 0),
      location: location.trim() || undefined,
      latitude: latNum !== undefined && Number.isFinite(latNum) ? latNum : undefined,
      longitude: lngNum !== undefined && Number.isFinite(lngNum) ? lngNum : undefined,
      photoDataUrl,
      priority,
      cardColor,
      done: editingId ? dreams.find((d) => d.id === editingId)?.done ?? false : false,
      nextStep: editingId ? dreams.find((d) => d.id === editingId)?.nextStep : undefined,
    };

    if (editingId) {
      onUpdateDream(editingId, payload);
    } else {
      onAddDream(payload);
    }
    setShowModal(false);
  };

  const handleToggleDone = (dream: DreamItem) => {
    const nextDone = !dream.done;
    onUpdateDream(dream.id, { done: nextDone });
    if (nextDone) {
      setCelebratingId(dream.id);
      setToastMsg('Marked as done!');
      setToastShareDream({ ...dream, done: true });
      window.setTimeout(() => setCelebratingId(null), 1200);
      window.setTimeout(() => {
        setToastMsg(null);
        setToastShareDream(null);
      }, 4200);
    }
  };

  const openDreamPostcard = (dream: DreamItem) => {
    const v = vaultSummary.byDreamId[dream.id] ?? { savedAmount: 0, remainingAmount: dream.targetCost, percent: dream.done ? 100 : 0, depositCount: 0 };
    onOpenPostcard({
      kind: 'dream',
      dream,
      savedAmount: v.savedAmount,
      percent: v.percent,
      currency,
      userName,
    });
  };

  const handleDeposit = (dream: DreamItem, amount: number) => {
    if (!Number.isFinite(amount) || amount <= 0) return;
    onFundDream(dream.id, amount);
    setFundAmountDraft('');
    setFundingDreamId(null);
    setToastShareDream(null);
    setToastMsg(`+${formatCurrency(amount, currency, 0)} saved to ${dream.title}!`);
    window.setTimeout(() => setToastMsg(null), 2600);
  };

  const ringRadius = 40;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - stats.achievedPercent / 100);

  return (
    <div className="h-full flex flex-col relative overflow-hidden">
      {/* Sharp Yellow Toast Banner (Video Match + Share Postcard CTA) */}
      {toastMsg && (
        <div
          role="status"
          className="fixed top-4 left-1/2 -translate-x-1/2 z-50 neo-card-sm rounded-[4px] bg-[#FCE166] text-[#18181A] px-4 py-2 text-xs sm:text-sm font-display font-extrabold whitespace-nowrap flex items-center gap-3 animate-sheet-pop"
        >
          <span className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0" />
            {toastMsg}
          </span>
          {toastShareDream && (
            <button
              type="button"
              onClick={() => openDreamPostcard(toastShareDream)}
              className="rounded-[4px] border-2 border-[#18181A] bg-white px-2.5 py-0.5 text-[11px] font-mono font-bold"
            >
              Share Card
            </button>
          )}
        </div>
      )}

      {/* Scrollable Dream Jar Body */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-24 space-y-5">
          {/* Header with Crisp Yellow X Close Button (Video Match) */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl font-display font-extrabold tracking-tight leading-none">
                Dream{' '}
                <span className="inline-block rounded-[4px] bg-[#FF94C2] text-[#18181A] border-2 border-[#18181A] shadow-[3px_3px_0px_#18181A] px-2 py-0.5 -rotate-2">
                  Jar
                </span>
              </h1>
              <p className="mt-1.5 text-sm text-[#18181A]/75 dark:text-[#FAF7F0]/75">
                Your adventures await.
              </p>
            </div>

            <button
              type="button"
              onPointerDown={spawnTapRipple}
              onClick={onClose}
              aria-label="Close Dream Jar"
              className="neo-btn w-10 h-10 rounded-[4px] bg-[#FCE166] text-[#18181A] flex items-center justify-center shrink-0"
            >
              <X className="w-5 h-5 stroke-[2.5]" />
            </button>
          </div>

          {/* 4 Sharp KPI Blocks */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="neo-card-sm rounded-[4px] bg-[#B4A4FF] dark:bg-[#2B2447] p-3.5 text-center text-[#18181A] dark:text-[#F1EEFF]">
              <p className="text-2xl font-mono font-extrabold tabular-nums">{stats.total}</p>
              <p className="text-[10px] font-mono tracking-[0.12em] font-bold opacity-80">TOTAL</p>
            </div>
            <div className="neo-card-sm rounded-[4px] bg-[#B9F27C] dark:bg-[#233317] p-3.5 text-center text-[#18181A] dark:text-[#EFFCE0]">
              <p className="text-2xl font-mono font-extrabold tabular-nums">{stats.done}</p>
              <p className="text-[10px] font-mono tracking-[0.12em] font-bold opacity-80">DONE</p>
            </div>
            <div className="neo-card-sm rounded-[4px] bg-[#FF94C2] dark:bg-[#3A1E2D] p-3.5 text-center text-[#18181A] dark:text-[#FFEBF4]">
              <p className="text-2xl font-mono font-extrabold tabular-nums">{stats.urgent}</p>
              <p className="text-[10px] font-mono tracking-[0.12em] font-bold opacity-80">URGENT</p>
            </div>
            <div className="neo-card-sm rounded-[4px] bg-[#80EFE6] dark:bg-[#193335] p-3.5 text-center text-[#18181A] dark:text-[#E6FFFD]">
              <p className="text-xl sm:text-2xl font-mono font-extrabold tabular-nums truncate">
                {formatCurrency(stats.neededAmount, currency, 0)}
              </p>
              <p className="text-[10px] font-mono tracking-[0.12em] font-bold opacity-80">NEEDED</p>
            </div>
          </div>

          {/* Directional Cross-Slide Content */}
          <div
            key={subTab}
            className={tabDir === 'right' ? 'animate-tab-right' : 'animate-tab-left'}
          >
            {/* HOME TAB */}
            {subTab === 'home' && (
              <div className="space-y-4">
                <div className="flex items-center gap-2 flex-wrap">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'todo', label: 'To Do' },
                      { id: 'done', label: 'Done' },
                      { id: 'hot', label: 'Hot' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={() => setFilter(f.id)}
                      className={`neo-btn rounded-[4px] px-3.5 py-2 text-xs font-display font-bold whitespace-nowrap shrink-0 ${
                        filter === f.id
                          ? 'bg-[#FCE166] text-[#18181A]'
                          : 'bg-white dark:bg-[#23232A] text-[#18181A] dark:text-[#FAF7F0]'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>

                {filteredDreams.length === 0 ? (
                  <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-10 text-center">
                    <Sparkles className="w-10 h-10 mx-auto text-[#FCE166]" />
                    <h2 className="mt-3 text-lg font-display font-extrabold">No dreams here!</h2>
                    <p className="mt-1 text-sm opacity-70">
                      Tap + to add your next big adventure.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="dream-list">
                    {filteredDreams.map((dream) => (
                      <article
                        key={dream.id}
                        className="relative neo-card rounded-[4px] overflow-hidden bg-white dark:bg-[#1E1E24] flex flex-col"
                      >
                        {/* Confetti Burst on Done */}
                        {celebratingId === dream.id && (
                          <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                            {Array.from({ length: 14 }).map((_, i) => (
                              <span
                                key={i}
                                className="animate-confetti absolute w-2.5 h-2.5 border border-[#18181A]"
                                style={{
                                  left: `${8 + ((i * 7) % 86)}%`,
                                  top: '8px',
                                  backgroundColor: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
                                  animationDelay: `${(i % 5) * 60}ms`,
                                }}
                              />
                            ))}
                          </div>
                        )}

                        {/* Color/Photo Banner */}
                        <div
                          className="relative h-28 border-b-2 border-[#18181A] p-3.5"
                          style={{ backgroundColor: dream.cardColor }}
                        >
                          {dream.photoDataUrl ? (
                            <img
                              src={dream.photoDataUrl}
                              alt={dream.title}
                              referrerPolicy="no-referrer"
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                          ) : (
                            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                              <Sparkles className="w-9 h-9 text-[#18181A]/75" />
                            </div>
                          )}
                          <div className="relative z-10 w-full flex items-start justify-between">
                            <span className="rounded-[4px] bg-white/95 text-[#18181A] border-2 border-[#18181A] px-2.5 py-0.5 text-xs font-bold">
                              {dream.category}
                            </span>
                            {dream.priority === 'urgent' && !dream.done && (
                              <span className="rounded-[4px] bg-[#FCE166] text-[#18181A] border-2 border-[#18181A] px-2 py-0.5 text-xs font-bold flex items-center gap-1">
                                <Flame className="w-3.5 h-3.5" />
                                Urgent
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Body */}
                        <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <h3
                              className={`text-lg font-display font-extrabold leading-snug ${
                                dream.done ? 'line-through opacity-65' : ''
                              }`}
                            >
                              {dream.title}
                            </h3>
                            {dream.description && (
                              <p className="mt-1 text-xs opacity-75 line-clamp-2">
                                {dream.description}
                              </p>
                            )}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-mono opacity-75">
                              <span className="capitalize font-semibold">{dream.priority}</span>
                              {dream.targetCost > 0 && (
                                <>
                                  <span>·</span>
                                  <span className="tabular-nums font-bold">
                                    {formatCurrency(dream.targetCost, currency, 0)}
                                  </span>
                                </>
                              )}
                              {dream.location && (
                                <>
                                  <span>·</span>
                                  <span>{dream.location}</span>
                                </>
                              )}
                              {dream.deadline && (
                                <>
                                  <span>·</span>
                                  <span>{dream.deadline}</span>
                                </>
                              )}
                            </div>
                            {/* Savings Vault Bar + Quick +Fund */}
                            {dream.targetCost > 0 && (() => {
                              const vault = vaultSummary.byDreamId[dream.id] ?? {
                                savedAmount: 0,
                                remainingAmount: dream.targetCost,
                                percent: 0,
                                depositCount: 0,
                              };
                              const isFunding = fundingDreamId === dream.id;
                              return (
                                <div className="mt-3 rounded-[4px] border-2 border-[#18181A]/20 dark:border-white/15 bg-[#FAF7F0] dark:bg-[#151519] p-2.5 space-y-2">
                                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono font-bold">
                                    <span className="flex items-center gap-1 opacity-80">
                                      <PiggyBank className="w-3.5 h-3.5" />
                                      {formatCurrency(vault.savedAmount, currency, 0)} /{' '}
                                      {formatCurrency(dream.targetCost, currency, 0)}
                                    </span>
                                    <span className="tabular-nums font-extrabold">
                                      {vault.percent}%
                                    </span>
                                  </div>
                                  <div className="h-2.5 rounded-[2px] border border-[#18181A] bg-white dark:bg-[#111115] overflow-hidden">
                                    <div
                                      className="h-full transition-all duration-300"
                                      style={{
                                        width: `${Math.max(vault.percent > 0 ? 4 : 0, vault.percent)}%`,
                                        backgroundColor: vault.percent >= 100 ? '#B9F27C' : '#80EFE6',
                                      }}
                                    />
                                  </div>

                                  {!dream.done && (
                                    !isFunding ? (
                                      <div className="flex items-center justify-between gap-2 pt-0.5">
                                        <span className="text-[10px] font-mono opacity-65 tabular-nums">
                                          {formatCurrency(vault.remainingAmount, currency, 0)} left
                                        </span>
                                        <button
                                          type="button"
                                          onPointerDown={spawnTapRipple}
                                          onClick={() => {
                                            setFundingDreamId(dream.id);
                                            setFundAmountDraft('');
                                          }}
                                          className="rounded-[4px] border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] px-2.5 py-0.5 text-[11px] font-mono font-extrabold"
                                        >
                                          + Fund vault
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="pt-1 space-y-1.5">
                                        <div className="flex flex-wrap items-center gap-1.5">
                                          {[500, 1000, 2500].map((amt) => (
                                            <button
                                              key={amt}
                                              type="button"
                                              onPointerDown={spawnTapRipple}
                                              onClick={() => handleDeposit(dream, amt)}
                                              className="rounded-[4px] border-2 border-[#18181A] bg-[#B9F27C] text-[#18181A] px-2 py-0.5 text-[11px] font-mono font-bold"
                                            >
                                              +{formatCurrency(amt, currency, 0)}
                                            </button>
                                          ))}
                                          <button
                                            type="button"
                                            onClick={() => setFundingDreamId(null)}
                                            className="ml-auto text-[11px] font-mono font-bold opacity-65"
                                          >
                                            Cancel
                                          </button>
                                        </div>
                                        <div className="flex items-center gap-1.5">
                                          <input
                                            type="number"
                                            min={1}
                                            value={fundAmountDraft}
                                            onChange={(e) => setFundAmountDraft(e.target.value)}
                                            placeholder="Custom amount"
                                            aria-label={`Fund amount for ${dream.title}`}
                                            className="neo-input flex-1 rounded-[4px] bg-white dark:bg-[#1E1E24] px-2 py-1 text-xs font-mono"
                                            autoFocus
                                          />
                                          <button
                                            type="button"
                                            onPointerDown={spawnTapRipple}
                                            onClick={() => handleDeposit(dream, Number(fundAmountDraft))}
                                            className="rounded-[4px] border-2 border-[#18181A] bg-[#80EFE6] text-[#18181A] px-2.5 py-1 text-xs font-bold"
                                          >
                                            Save
                                          </button>
                                        </div>
                                      </div>
                                    )
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          <div className="flex items-center gap-2 pt-2">
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={() => openEditModal(dream)}
                              className="neo-btn flex-1 rounded-[4px] bg-[#80EFE6] text-[#18181A] py-2 text-xs font-display font-bold flex items-center justify-center gap-1.5"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={() => handleToggleDone(dream)}
                              className={`neo-btn flex-1 rounded-[4px] py-2 text-xs font-display font-bold flex items-center justify-center gap-1.5 ${
                                dream.done
                                  ? 'bg-[#FCE166] text-[#18181A]'
                                  : 'bg-[#B9F27C] text-[#18181A]'
                              }`}
                            >
                              {dream.done ? (
                                <>
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  Undo
                                </>
                              ) : (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  Done
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={() => openDreamPostcard(dream)}
                              aria-label={`Share postcard for "${dream.title}"`}
                              title="Share Dream Postcard"
                              className="neo-btn w-9 h-9 rounded-[4px] bg-[#FCE166] text-[#18181A] flex items-center justify-center shrink-0"
                            >
                              <Share2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={() => onDeleteDream(dream.id)}
                              aria-label={`Delete dream "${dream.title}"`}
                              className="neo-btn w-9 h-9 rounded-[4px] bg-[#FF94C2] text-[#18181A] flex items-center justify-center shrink-0"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* MAP TAB */}
            {subTab === 'map' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                <div className="lg:col-span-8 neo-card rounded-[4px] bg-[#DDF5FF] dark:bg-[#16232D] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <div>
                      <h2 className="text-base font-display font-extrabold">World Dream Map</h2>
                      <p className="text-xs opacity-70">
                        {geoDreams.length} pinned{' '}
                        {geoDreams.length === 1 ? 'destination' : 'destinations'} — click any pin
                        to inspect
                      </p>
                    </div>
                    <button
                      type="button"
                      onPointerDown={spawnTapRipple}
                      onClick={openNewModal}
                      className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-3 py-1.5 text-xs font-bold whitespace-nowrap"
                    >
                      + Pin dream
                    </button>
                  </div>

                  <div className="rounded-[4px] border-2 border-[#18181A] bg-[#8FE3F9]/40 dark:bg-[#101A23] overflow-hidden">
                    <svg
                      viewBox="0 0 800 400"
                      className="w-full h-auto block"
                      role="img"
                      aria-label="Interactive world map of dream locations"
                    >
                      {[100, 200, 300].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="800"
                          y2={y}
                          stroke="currentColor"
                          strokeOpacity="0.12"
                          strokeDasharray="4 4"
                        />
                      ))}
                      {[160, 320, 480, 640].map((x) => (
                        <line
                          key={x}
                          x1={x}
                          y1="0"
                          x2={x}
                          y2="400"
                          stroke="currentColor"
                          strokeOpacity="0.12"
                          strokeDasharray="4 4"
                        />
                      ))}

                      <g
                        className="fill-[#FAF7F0] dark:fill-[#263442] stroke-[#18181A] dark:stroke-[#5C7A96]"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      >
                        <path d="M 58 64 L 112 52 L 178 58 L 236 74 L 248 106 L 214 134 L 194 156 L 178 182 L 154 196 L 138 176 L 122 152 L 96 130 L 72 98 Z" />
                        <path d="M 262 34 L 318 28 L 332 62 L 296 76 L 270 60 Z" />
                        <path d="M 336 62 L 358 60 L 362 72 L 340 74 Z" />
                        <path d="M 196 206 L 240 208 L 278 238 L 288 272 L 260 326 L 240 364 L 222 356 L 214 300 L 198 250 Z" />
                        <path d="M 374 74 L 414 54 L 464 58 L 486 84 L 474 114 L 444 128 L 418 118 L 392 124 L 372 108 Z" />
                        <path d="M 366 86 L 378 82 L 382 98 L 368 100 Z" />
                        <path d="M 374 142 L 434 136 L 476 154 L 504 198 L 492 246 L 464 306 L 432 322 L 412 282 L 404 234 L 368 196 Z" />
                        <path d="M 498 264 L 510 262 L 508 292 L 496 290 Z" />
                        <path d="M 484 62 L 578 52 L 668 64 L 724 88 L 704 136 L 672 174 L 636 196 L 614 182 L 584 218 L 560 216 L 544 176 L 514 166 L 486 132 Z" />
                        <path d="M 692 114 L 710 108 L 718 134 L 702 150 L 690 140 Z" />
                        <path d="M 622 214 L 668 220 L 676 234 L 626 232 Z" />
                        <path d="M 642 260 L 714 256 L 742 292 L 728 334 L 674 338 L 638 312 Z" />
                        <path d="M 756 322 L 770 318 L 766 346 L 752 344 Z" />
                      </g>

                      {geoDreams.map((dream) => {
                        const pos = projectLatLngToSvg(dream.latitude!, dream.longitude!, 800, 400);
                        const isSelected = selectedMapDream?.id === dream.id;
                        return (
                          <g
                            key={dream.id}
                            onClick={() => setSelectedMapDreamId(dream.id)}
                            className="cursor-pointer"
                          >
                            {isSelected && (
                              <circle
                                cx={pos.x}
                                cy={pos.y}
                                r="18"
                                fill={dream.cardColor}
                                fillOpacity="0.35"
                              />
                            )}
                            <circle
                              cx={pos.x}
                              cy={pos.y}
                              r={isSelected ? 10 : 7.5}
                              fill={dream.done ? '#B9F27C' : dream.cardColor}
                              stroke="#18181A"
                              strokeWidth="2.5"
                            />
                          </g>
                        );
                      })}
                    </svg>
                  </div>
                </div>

                <div className="lg:col-span-4 space-y-4">
                  {selectedMapDream ? (
                    <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-3">
                      <div className="flex items-center gap-2 text-xs font-mono font-bold opacity-70">
                        <MapPin className="w-4 h-4 text-[#D94A8C]" />
                        <span>{selectedMapDream.location}</span>
                      </div>
                      <h3 className="text-xl font-display font-extrabold">
                        {selectedMapDream.title}
                      </h3>
                      {selectedMapDream.description && (
                        <p className="text-sm opacity-80">{selectedMapDream.description}</p>
                      )}
                      <p className="text-xs font-mono tabular-nums opacity-70">
                        {selectedMapDream.latitude?.toFixed(3)},{' '}
                        {selectedMapDream.longitude?.toFixed(3)} ·{' '}
                        {formatCurrency(selectedMapDream.targetCost, currency, 0)}
                      </p>
                      <div className="flex gap-2 pt-2">
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => handleToggleDone(selectedMapDream)}
                          className="neo-btn flex-1 rounded-[4px] bg-[#B9F27C] text-[#18181A] py-2 text-xs font-display font-bold"
                        >
                          {selectedMapDream.done ? 'Mark To Do' : 'Mark achieved ✓'}
                        </button>
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => openEditModal(selectedMapDream)}
                          className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] px-3 py-2 text-xs font-bold"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-6 text-center text-sm opacity-75">
                      Add latitude &amp; longitude (or pick a city preset) to plot dreams on the
                      map.
                    </div>
                  )}

                  <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-4 space-y-2">
                    <p className="text-xs font-mono font-bold opacity-65">PINNED PLACES</p>
                    {geoDreams.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => setSelectedMapDreamId(d.id)}
                        className={`w-full text-left rounded-[4px] border-2 px-3 py-2 text-xs font-bold flex items-center justify-between gap-2 ${
                          selectedMapDream?.id === d.id
                            ? 'border-[#18181A] bg-[#FCE166] text-[#18181A]'
                            : 'border-transparent hover:bg-[#FAF7F0] dark:hover:bg-[#2A2A34]'
                        }`}
                      >
                        <span className="truncate">{d.location ?? d.title}</span>
                        <span className="font-mono opacity-70">{d.done ? 'Done' : d.priority}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* JOURNEY TAB */}
            {subTab === 'journey' && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Yellow Progress Hero */}
                  <section className="lg:col-span-6 neo-card rounded-[4px] bg-[#FCE166] dark:bg-[#2B2718] p-5 sm:p-6 text-[#18181A] dark:text-[#FAF7F0]">
                    <p className="text-[11px] font-mono tracking-[0.14em] font-bold opacity-75">
                      SMALL STEPS. REAL STORIES.
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-4">
                      <div>
                        <h2 className="text-2xl sm:text-3xl font-display font-extrabold leading-tight">
                          Your dreams, in motion.
                        </h2>
                        <p className="mt-2 text-sm opacity-80">
                          {stats.done === 0
                            ? 'Next milestone: your first win.'
                            : stats.done < 5
                              ? `Next milestone: five wins (${stats.done}/5).`
                              : 'You are living your list!'}
                        </p>
                      </div>

                      <div className="relative w-24 h-24 shrink-0">
                        <svg viewBox="0 0 96 96" className="w-full h-full -rotate-90">
                          <circle
                            cx="48"
                            cy="48"
                            r={ringRadius}
                            fill="none"
                            className="stroke-[#18181A]/20 dark:stroke-white/20"
                            strokeWidth="10"
                          />
                          <circle
                            cx="48"
                            cy="48"
                            r={ringRadius}
                            fill="none"
                            stroke="#18181A"
                            className="dark:stroke-[#FCE166]"
                            strokeWidth="10"
                            strokeDasharray={ringCirc}
                            strokeDashoffset={ringOffset}
                            strokeLinecap="butt"
                          />
                        </svg>
                        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                          <span className="font-mono text-base font-extrabold tabular-nums">
                            {stats.achievedPercent}%
                          </span>
                          <span className="text-[9px] font-mono opacity-80">
                            {stats.done}/{stats.total}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 pt-4 border-t-2 border-[#18181A]/15 dark:border-white/15 flex items-center justify-between text-xs font-bold">
                      <span>
                        <strong className="font-mono text-base mr-1">
                          {stats.total - stats.done}
                        </strong>
                        still to explore
                      </span>
                      <span>
                        <strong className="font-mono text-base mr-1">{stats.done}</strong>
                        memories made
                      </span>
                    </div>
                  </section>

                  {/* Spotlight "One small next step" */}
                  <section className="lg:col-span-6 neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] p-5 space-y-4">
                    <p className="text-[11px] font-mono tracking-[0.14em] font-bold opacity-65">
                      MAKE THIS ONE HAPPEN
                    </p>

                    {activeSpotlightDream ? (
                      <>
                        <div>
                          <h3 className="text-xl font-display font-extrabold">
                            {activeSpotlightDream.title}
                          </h3>
                          <p className="mt-1 text-xs opacity-70">
                            {activeSpotlightDream.category} ·{' '}
                            {activeSpotlightDream.location ?? 'Anywhere'}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-[#18181A]/15 dark:border-white/15">
                          <label htmlFor="next-step-input" className="block text-sm font-bold">
                            One small next step
                          </label>
                          <p className="text-xs opacity-70 mb-2">
                            What&apos;s one thing you can do this week to get closer?
                          </p>
                          <div className="flex gap-2">
                            <input
                              id="next-step-input"
                              type="text"
                              value={
                                stepDrafts[activeSpotlightDream.id] ??
                                activeSpotlightDream.nextStep ??
                                ''
                              }
                              onChange={(e) =>
                                setStepDrafts((prev) => ({
                                  ...prev,
                                  [activeSpotlightDream.id]: e.target.value,
                                }))
                              }
                              placeholder="One thing you can do this week"
                              className="neo-input flex-1 rounded-[4px] bg-[#FAF7F0] dark:bg-[#141418] px-3 py-2 text-sm"
                            />
                            <button
                              type="button"
                              onPointerDown={spawnTapRipple}
                              onClick={() => {
                                const text = (
                                  stepDrafts[activeSpotlightDream.id] ??
                                  activeSpotlightDream.nextStep ??
                                  ''
                                ).trim();
                                onUpdateDream(activeSpotlightDream.id, { nextStep: text });
                                setToastMsg('Saved next step!');
                                window.setTimeout(() => setToastMsg(null), 2000);
                              }}
                              className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] px-4 py-2 text-xs font-display font-bold whitespace-nowrap shrink-0"
                            >
                              Save step
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => openEditModal(activeSpotlightDream)}
                            className="neo-btn rounded-[4px] bg-[#FCE166] text-[#18181A] py-2.5 text-xs font-display font-bold flex items-center justify-center gap-1"
                          >
                            Edit dream
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onPointerDown={spawnTapRipple}
                            onClick={() => handleToggleDone(activeSpotlightDream)}
                            className="neo-btn rounded-[4px] bg-[#80EFE6] text-[#18181A] py-2.5 text-xs font-display font-bold flex items-center justify-center gap-1"
                          >
                            Mark achieved
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </button>
                        </div>
                      </>
                    ) : (
                      <p className="py-6 text-sm opacity-75">
                        Every dream in your jar is achieved! Add a new adventure to keep the streak
                        alive.
                      </p>
                    )}
                  </section>
                </div>

                {/* Milestones Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {[
                    {
                      title: 'First win',
                      sub: 'One dream lived',
                      unlocked: stats.done >= 1,
                    },
                    {
                      title: 'Five wins',
                      sub: `${Math.min(5, stats.done)} of 5 achieved`,
                      unlocked: stats.done >= 5,
                    },
                    {
                      title: 'All achieved',
                      sub: 'Your current list',
                      unlocked: stats.total > 0 && stats.done === stats.total,
                    },
                  ].map((m) => (
                    <div
                      key={m.title}
                      className={`neo-card-sm rounded-[4px] p-4 text-center ${
                        m.unlocked
                          ? 'bg-[#B9F27C] text-[#18181A]'
                          : 'bg-white dark:bg-[#1E1E24] opacity-75'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-[4px] border-2 border-[#18181A] bg-white/80 dark:bg-[#17171A] mx-auto flex items-center justify-center">
                        {m.unlocked ? (
                          <Check className="w-5 h-5 text-[#18181A] dark:text-[#B9F27C]" />
                        ) : (
                          <Flag className="w-4 h-4" />
                        )}
                      </div>
                      <p className="mt-2.5 text-sm font-display font-extrabold">{m.title}</p>
                      <p className="text-xs opacity-75">{m.sub}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* SETTINGS TAB */}
            {subTab === 'settings' && (
              <div className="max-w-xl space-y-4">
                <div className="neo-card rounded-[4px] bg-[#B4A4FF] dark:bg-[#2B2447] p-5 flex items-center gap-4 text-[#18181A] dark:text-[#F1EEFF]">
                  <div className="w-12 h-12 rounded-[4px] bg-[#FCE166] border-2 border-[#18181A] flex items-center justify-center text-[#18181A]">
                    <Star className="w-5 h-5 fill-[#18181A]" />
                  </div>
                  <div>
                    <h2 className="text-xl font-display font-extrabold">Dream Chaser</h2>
                    <p className="text-xs opacity-80">{stats.total} dreams tracked on this device</p>
                  </div>
                </div>

                <div className="neo-card rounded-[4px] bg-white dark:bg-[#1E1E24] divide-y-2 divide-[#18181A]/10 dark:divide-white/10">
                  <button
                    type="button"
                    onPointerDown={spawnTapRipple}
                    onClick={() =>
                      downloadTextFile(
                        `lumen-dreams-${new Date().toISOString().slice(0, 10)}.json`,
                        JSON.stringify(dreams, null, 2),
                        'application/json'
                      )
                    }
                    className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-[#FAF7F0] dark:hover:bg-[#282832] transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <Download className="w-5 h-5" />
                      <div>
                        <p className="text-sm font-bold">Export Dreams</p>
                        <p className="text-xs opacity-65">Save your bucket list as a JSON file</p>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold">JSON &rarr;</span>
                  </button>

                  <div className="p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#C81E4B] dark:text-[#FF85A2]">
                        Clear All Dreams
                      </p>
                      <p className="text-xs opacity-65">This removes all items from Dream Jar</p>
                    </div>
                    {!confirmClear ? (
                      <button
                        type="button"
                        onPointerDown={spawnTapRipple}
                        onClick={() => setConfirmClear(true)}
                        className="neo-btn rounded-[4px] bg-[#FF94C2] text-[#18181A] px-3 py-1.5 text-xs font-bold"
                      >
                        Clear
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmClear(false)}
                          className="px-3 py-1.5 rounded-[4px] border-2 border-[#18181A] text-xs font-bold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onPointerDown={spawnTapRipple}
                          onClick={() => {
                            onClearAllDreams();
                            setConfirmClear(false);
                          }}
                          className="neo-btn rounded-[4px] bg-[#C81E4B] text-white px-3 py-1.5 text-xs font-bold"
                        >
                          Confirm
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Floating Pink Square + FAB (Video Match) */}
      <div className="pointer-events-none absolute bottom-[76px] right-4 sm:right-8 z-30">
        <button
          type="button"
          onPointerDown={spawnTapRipple}
          onClick={openNewModal}
          aria-label="New Dream"
          className="pointer-events-auto neo-btn w-12 h-12 rounded-[4px] bg-[#FF94C2] text-[#18181A] flex items-center justify-center"
        >
          <Plus className="w-6 h-6 stroke-[2.5]" />
        </button>
      </div>

      {/* Dedicated Sharp Bottom Navigation Bar (Video Match — Zero Double Chrome) */}
      <nav
        aria-label="Dream Jar views"
        role="tablist"
        className="shrink-0 z-20 border-t-2 border-[#18181A] dark:border-[#2C2C34] bg-[#FAF7F0] dark:bg-[#141418] px-2 py-1.5"
      >
        <div className="grid grid-cols-4 gap-1.5 max-w-2xl mx-auto">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'map', label: 'Map', icon: Compass },
              { id: 'journey', label: 'Journey', icon: Flag },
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
                    ? 'bg-[#FCE166] text-[#18181A] border-2 border-[#18181A] shadow-[2px_2px_0px_#18181A]'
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

      {/* NEW / EDIT DREAM MODAL */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dream-modal-title"
        >
          <div className="neo-card animate-sheet-pop w-full sm:max-w-lg rounded-t-[8px] sm:rounded-[4px] bg-[#FAF7F0] dark:bg-[#1B1B20] p-5 sm:p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between gap-3 pb-3">
              <h2 id="dream-modal-title" className="text-xl font-display font-extrabold">
                {editingId ? 'Edit Dream' : 'New Dream'}
              </h2>
              <button
                type="button"
                onPointerDown={spawnTapRipple}
                onClick={() => setShowModal(false)}
                aria-label="Close dream dialog"
                className="neo-btn w-10 h-10 rounded-[4px] bg-[#FF94C2] text-[#18181A] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-2 space-y-4">
              <div>
                <label
                  htmlFor="dream-title-input"
                  className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                >
                  DREAM TITLE
                </label>
                <input
                  id="dream-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (formError) setFormError('');
                  }}
                  placeholder="e.g. See cherry blossoms in Kyoto..."
                  className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3.5 py-2.5 text-sm"
                  autoFocus
                />
                {formError && (
                  <p
                    role="alert"
                    className="mt-1.5 text-xs font-semibold text-[#C81E4B] dark:text-[#FF85A2]"
                  >
                    {formError}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="dream-desc-input"
                  className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                >
                  DESCRIPTION
                </label>
                <textarea
                  id="dream-desc-input"
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why does this mean so much to you?"
                  className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3.5 py-2 text-sm resize-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="dream-cat-select"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    CATEGORY
                  </label>
                  <select
                    id="dream-cat-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DreamItem['category'])}
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm"
                  >
                    {DREAM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="dream-deadline-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    DEADLINE
                  </label>
                  <input
                    id="dream-deadline-input"
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="dream-cost-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    ESTIMATED COST
                  </label>
                  <input
                    id="dream-cost-input"
                    type="number"
                    min={0}
                    value={targetCost}
                    onChange={(e) => setTargetCost(e.target.value)}
                    placeholder="e.g. 5000"
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dream-location-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    LOCATION
                  </label>
                  <input
                    id="dream-location-input"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g. Kyoto, Japan"
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2.5 text-sm"
                  />
                </div>
              </div>

              {/* Quick city coordinate presets */}
              <div>
                <span className="block text-[10px] font-mono font-bold opacity-65 mb-1.5">
                  QUICK MAP PINS
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {CITY_PRESETS.map((city) => (
                    <button
                      key={city.name}
                      type="button"
                      onClick={() => {
                        setLocation(city.name);
                        setLatitude(String(city.lat));
                        setLongitude(String(city.lng));
                      }}
                      className="px-2.5 py-1 rounded-[4px] border border-[#18181A]/40 bg-white dark:bg-[#26262F] text-[11px] font-medium hover:bg-[#80EFE6] hover:text-[#18181A]"
                    >
                      {city.name.split(',')[0]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="dream-lat-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    LATITUDE
                  </label>
                  <input
                    id="dream-lat-input"
                    type="number"
                    step="0.0001"
                    value={latitude}
                    onChange={(e) => setLatitude(e.target.value)}
                    placeholder="35.0116"
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dream-lng-input"
                    className="block text-[11px] font-mono font-bold opacity-70 mb-1"
                  >
                    LONGITUDE
                  </label>
                  <input
                    id="dream-lng-input"
                    type="number"
                    step="0.0001"
                    value={longitude}
                    onChange={(e) => setLongitude(e.target.value)}
                    placeholder="135.7681"
                    className="neo-input w-full rounded-[4px] bg-white dark:bg-[#141418] px-3 py-2 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              {/* Local Photo Upload */}
              <div>
                <span className="block text-[11px] font-mono font-bold opacity-70 mb-1">
                  PHOTO (OPTIONAL)
                </span>
                <div className="flex items-center gap-3">
                  <label className="neo-btn cursor-pointer rounded-[4px] bg-white dark:bg-[#26262F] px-3.5 py-2 text-xs font-bold flex items-center gap-2">
                    <Upload className="w-4 h-4" />
                    <span>{photoDataUrl ? 'Change image' : 'Upload image'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {photoDataUrl && (
                    <button
                      type="button"
                      onClick={() => setPhotoDataUrl(undefined)}
                      className="text-xs font-semibold text-[#C81E4B] dark:text-[#FF85A2]"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              {/* Priority */}
              <div>
                <span className="block text-[11px] font-mono font-bold opacity-70 mb-1.5">
                  PRIORITY
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'someday', label: 'Someday' },
                      { id: 'soon', label: 'Soon' },
                      { id: 'urgent', label: 'Urgent' },
                    ] as const
                  ).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPriority(p.id)}
                      className={`py-2 rounded-[4px] border-2 border-[#18181A] text-xs font-bold ${
                        priority === p.id
                          ? 'bg-[#FCE166] text-[#18181A] shadow-[2px_2px_0px_#18181A]'
                          : 'bg-white dark:bg-[#26262F] text-[#18181A] dark:text-[#FAF7F0]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 16 Card Color Swatches */}
              <div>
                <span className="block text-[11px] font-mono font-bold opacity-70 mb-1.5">
                  CARD COLOR
                </span>
                <div className="grid grid-cols-8 gap-2">
                  {CARD_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setCardColor(hex)}
                      aria-label={`Select card color ${hex}`}
                      className={`h-8 rounded-[4px] border-2 ${
                        cardColor === hex
                          ? 'border-[#18181A] ring-2 ring-[#18181A] dark:ring-white scale-105'
                          : 'border-[#18181A]/40'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <button
                type="submit"
                onPointerDown={spawnTapRipple}
                className="neo-btn w-full rounded-[4px] bg-[#B9F27C] text-[#18181A] py-3 text-sm font-display font-extrabold"
              >
                Save Dream
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
