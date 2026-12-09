import React from 'react';
import {
  BookOpen,
  Brain,
  ClipboardList,
  Coffee,
  Droplets,
  Dumbbell,
  Footprints,
  HeartPulse,
  Laptop,
  Leaf,
  Moon,
  Music,
  Palette,
  PenTool,
  Rocket,
  Sparkles,
  Star,
  Sun,
  Target,
  Utensils,
  Wallet,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export type LumenIconId =
  | 'star'
  | 'target'
  | 'laptop'
  | 'sun'
  | 'dumbbell'
  | 'book'
  | 'pen'
  | 'wallet'
  | 'palette'
  | 'rocket'
  | 'utensils'
  | 'brain'
  | 'droplets'
  | 'moon'
  | 'footprints'
  | 'heart-pulse'
  | 'music'
  | 'zap'
  | 'leaf'
  | 'coffee'
  | 'clipboard'
  | 'sparkles';

export interface IconOption {
  id: LumenIconId;
  label: string;
}

const ICON_COMPONENTS: Record<LumenIconId, LucideIcon> = {
  star: Star,
  target: Target,
  laptop: Laptop,
  sun: Sun,
  dumbbell: Dumbbell,
  book: BookOpen,
  pen: PenTool,
  wallet: Wallet,
  palette: Palette,
  rocket: Rocket,
  utensils: Utensils,
  brain: Brain,
  droplets: Droplets,
  moon: Moon,
  footprints: Footprints,
  'heart-pulse': HeartPulse,
  music: Music,
  zap: Zap,
  leaf: Leaf,
  coffee: Coffee,
  clipboard: ClipboardList,
  sparkles: Sparkles,
};

// Seamless fallback so any legacy saved emoji strings render as crisp vector icons
const LEGACY_EMOJI_MAP: Record<string, LumenIconId> = {
  '⭐': 'star',
  '🎯': 'target',
  '💻': 'laptop',
  '☀️': 'sun',
  '☀': 'sun',
  '🏋️': 'dumbbell',
  '🏋': 'dumbbell',
  '📚': 'book',
  '✍️': 'pen',
  '✍': 'pen',
  '💰': 'wallet',
  '🎨': 'palette',
  '🚀': 'rocket',
  '🥗': 'utensils',
  '🧘': 'brain',
  '💧': 'droplets',
  '🌙': 'moon',
  '🏃': 'footprints',
  '💊': 'heart-pulse',
  '🎸': 'music',
  '⚡': 'zap',
  '🌿': 'leaf',
  '☕': 'coffee',
  '📋': 'clipboard',
  '✨': 'sparkles',
};

export const TASK_ICON_OPTIONS: IconOption[] = [
  { id: 'star', label: 'Priority' },
  { id: 'target', label: 'Focus goal' },
  { id: 'laptop', label: 'Deep work' },
  { id: 'sun', label: 'Morning routine' },
  { id: 'dumbbell', label: 'Strength training' },
  { id: 'book', label: 'Reading' },
  { id: 'pen', label: 'Writing' },
  { id: 'wallet', label: 'Finance' },
  { id: 'palette', label: 'Design' },
  { id: 'rocket', label: 'Launch' },
  { id: 'utensils', label: 'Nutrition' },
  { id: 'brain', label: 'Mindfulness' },
];

export const HABIT_ICON_OPTIONS: IconOption[] = [
  { id: 'sun', label: 'Sunlight' },
  { id: 'book', label: 'Reading' },
  { id: 'droplets', label: 'Hydration' },
  { id: 'moon', label: 'Sleep wind-down' },
  { id: 'footprints', label: 'Walking' },
  { id: 'brain', label: 'Meditation' },
  { id: 'pen', label: 'Journaling' },
  { id: 'utensils', label: 'Clean eating' },
  { id: 'heart-pulse', label: 'Health check' },
  { id: 'music', label: 'Practice music' },
];

export const TEMPLATE_ICON_OPTIONS: IconOption[] = [
  { id: 'zap', label: 'High energy' },
  { id: 'leaf', label: 'Reset & calm' },
  { id: 'rocket', label: 'Sprint' },
  { id: 'book', label: 'Study' },
  { id: 'dumbbell', label: 'Training' },
  { id: 'target', label: 'Focused' },
];

export function resolveIconId(raw?: string): LumenIconId {
  if (!raw) return 'star';
  const trimmed = raw.trim();
  if (trimmed in ICON_COMPONENTS) {
    return trimmed as LumenIconId;
  }
  if (trimmed in LEGACY_EMOJI_MAP) {
    return LEGACY_EMOJI_MAP[trimmed];
  }
  return 'star';
}

interface LumenIconProps {
  name?: string;
  className?: string;
}

export const LumenIcon: React.FC<LumenIconProps> = ({ name, className = 'w-4 h-4' }) => {
  const id = resolveIconId(name);
  const IconComp = ICON_COMPONENTS[id];
  return <IconComp className={className} aria-hidden="true" />;
};
