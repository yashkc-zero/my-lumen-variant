import type { CurrencyCode, DreamItem } from '../types';
import { formatCurrency, formatDurationFull } from './plannerLogic';

export type PostcardTheme = 'light' | 'dark';

export interface DreamPostcardPayload {
  kind: 'dream';
  dream: DreamItem;
  savedAmount: number;
  percent: number;
  currency: CurrencyCode;
  userName: string;
}

export interface WeeklyPostcardPayload {
  kind: 'weekly';
  weekStartKey: string;
  weekEndKey: string;
  tasksCompleted: number;
  tasksTotal: number;
  focusMinutes: number;
  habitsHitPercent: number;
  dreamSaved: number;
  intention: string;
  currency: CurrencyCode;
  userName: string;
}

export type PostcardPayload = DreamPostcardPayload | WeeklyPostcardPayload;

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) break;
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  const lastIdx = lines.length - 1;
  while (ctx.measureText(lines[lastIdx]).width > maxWidth && lines[lastIdx].length > 3) {
    lines[lastIdx] = `${lines[lastIdx].slice(0, -2)}…`;
  }
  return lines;
}

function drawNeoRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke: string,
  shadowColor: string,
  shadowOffset = 10,
  borderWidth = 5
) {
  ctx.save();
  ctx.fillStyle = shadowColor;
  ctx.fillRect(x + shadowOffset, y + shadowOffset, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.lineWidth = borderWidth;
  ctx.strokeStyle = stroke;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}

function drawDottedBackground(ctx: CanvasRenderingContext2D, w: number, h: number, theme: PostcardTheme) {
  ctx.fillStyle = theme === 'dark' ? '#131317' : '#FAF7F0';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(24,24,26,0.12)';
  const gap = 36;
  for (let y = 24; y < h; y += gap) {
    for (let x = 24; x < w; x += gap) {
      ctx.beginPath();
      ctx.arc(x, y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderPostcardDataUrl(
  payload: PostcardPayload,
  theme: PostcardTheme = 'light'
): string {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const ink = theme === 'dark' ? '#FAF7F0' : '#18181A';
  const border = theme === 'dark' ? '#FAF7F0' : '#18181A';
  const shadow = theme === 'dark' ? '#000000' : '#18181A';
  const cardBg = theme === 'dark' ? '#1E1E24' : '#FFFFFF';
  const mutedInk = theme === 'dark' ? 'rgba(250,247,240,0.68)' : 'rgba(24,24,26,0.65)';

  drawDottedBackground(ctx, W, H, theme);

  // Outer Poster Frame
  drawNeoRect(ctx, 64, 64, W - 128, H - 128, cardBg, border, shadow, 14, 6);

  if (payload.kind === 'dream') {
    const { dream, savedAmount, percent, currency, userName } = payload;

    // Top color banner inside card
    const bannerH = 380;
    ctx.save();
    ctx.fillStyle = dream.cardColor || '#FF94C2';
    ctx.fillRect(67, 67, W - 134, bannerH);
    ctx.lineWidth = 6;
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.moveTo(64, 67 + bannerH);
    ctx.lineTo(W - 64, 67 + bannerH);
    ctx.stroke();

    // Subtle geometric sparkle accents in banner
    ctx.strokeStyle = 'rgba(24,24,26,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W - 210, 240, 88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W - 210, 240, 44, 0, Math.PI * 2);
    ctx.stroke();

    // Tilted status stamp
    ctx.translate(120, 148);
    ctx.rotate(-0.04);
    const stampFill = dream.done ? '#B9F27C' : '#FCE166';
    const stampLabel = dream.done ? '✓ DREAM ACHIEVED' : '★ DREAM IN MOTION';
    drawNeoRect(ctx, 0, 0, 390, 68, stampFill, '#18181A', '#18181A', 7, 4);
    ctx.fillStyle = '#18181A';
    ctx.font = '800 26px "JetBrains Mono", monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText(stampLabel, 24, 36);
    ctx.restore();

    // Category + Location pill on banner bottom-left
    drawNeoRect(ctx, 118, 355, 220, 56, '#FFFFFF', '#18181A', '#18181A', 5, 4);
    ctx.fillStyle = '#18181A';
    ctx.font = '800 24px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(dream.category.toUpperCase(), 142, 384);

    if (dream.location) {
      // Crisp geometric vector map pin (zero emojis)
      ctx.save();
      const px = 380;
      const py = 381;
      ctx.fillStyle = '#18181A';
      ctx.beginPath();
      ctx.arc(px, py - 4, 9, Math.PI, 0, false);
      ctx.lineTo(px, py + 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = dream.cardColor || '#FF94C2';
      ctx.beginPath();
      ctx.arc(px, py - 4, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#18181A';
      ctx.font = '700 24px "JetBrains Mono", monospace';
      ctx.textBaseline = 'middle';
      ctx.fillText(dream.location.slice(0, 26), 400, 384);
    }

    // Dream Title
    ctx.fillStyle = ink;
    ctx.font = '800 62px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'top';
    const titleLines = wrapText(ctx, dream.title, W - 240, 3);
    let cursorY = 496;
    for (const line of titleLines) {
      ctx.fillText(line, 118, cursorY);
      cursorY += 76;
    }

    // Description
    if (dream.description) {
      cursorY += 12;
      ctx.fillStyle = mutedInk;
      ctx.font = '500 30px "Plus Jakarta Sans", sans-serif';
      const descLines = wrapText(ctx, dream.description, W - 240, 2);
      for (const line of descLines) {
        ctx.fillText(line, 118, cursorY);
        cursorY += 42;
      }
    }

    // Savings Vault Progress Box
    const vaultY = Math.max(cursorY + 42, 820);
    drawNeoRect(
      ctx,
      118,
      vaultY,
      W - 236,
      206,
      theme === 'dark' ? '#25252E' : '#FAF7F0',
      border,
      shadow,
      8,
      4
    );

    ctx.fillStyle = mutedInk;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('SAVINGS VAULT PROGRESS', 152, vaultY + 26);

    ctx.fillStyle = ink;
    ctx.font = '800 42px "JetBrains Mono", monospace';
    const vaultText =
      dream.targetCost > 0
        ? `${formatCurrency(savedAmount, currency, 0)} / ${formatCurrency(dream.targetCost, currency, 0)}`
        : dream.done
          ? 'PRICELESS MEMORY'
          : 'NO BUDGET NEEDED';
    ctx.fillText(vaultText, 152, vaultY + 64);

    // Chunky Progress Bar
    const barX = 152;
    const barY = vaultY + 132;
    const barW = W - 304;
    const barH = 38;
    ctx.fillStyle = theme === 'dark' ? '#141418' : '#FFFFFF';
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = dream.done ? '#B9F27C' : '#80EFE6';
    const fillW = Math.max(percent > 0 ? 18 : 0, Math.round((barW * percent) / 100));
    ctx.fillRect(barX, barY, fillW, barH);
    ctx.lineWidth = 4;
    ctx.strokeStyle = border;
    ctx.strokeRect(barX, barY, barW, barH);

    // Percent badge right-aligned
    ctx.fillStyle = ink;
    ctx.font = '800 32px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${percent}%`, W - 152, vaultY + 72);
    ctx.textAlign = 'left';

    // Footer metadata strip
    ctx.fillStyle = mutedInk;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'bottom';
    const coords =
      typeof dream.latitude === 'number' && typeof dream.longitude === 'number'
        ? `${dream.latitude.toFixed(2)}°N · ${dream.longitude.toFixed(2)}°E`
        : dream.deadline
          ? `TARGET ${dream.deadline}`
          : `${userName.toUpperCase()}'S BUCKET LIST`;
    ctx.fillText(coords, 118, H - 122);

    ctx.textAlign = 'right';
    ctx.fillStyle = ink;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText('LUMEN · DREAM JAR', W - 118, H - 122);
    ctx.textAlign = 'left';
  } else {
    const {
      weekStartKey,
      weekEndKey,
      tasksCompleted,
      tasksTotal,
      focusMinutes,
      habitsHitPercent,
      dreamSaved,
      intention,
      currency,
      userName,
    } = payload;

    // Header band
    ctx.save();
    ctx.fillStyle = '#FCE166';
    ctx.fillRect(67, 67, W - 134, 240);
    ctx.lineWidth = 6;
    ctx.strokeStyle = border;
    ctx.beginPath();
    ctx.moveTo(64, 307);
    ctx.lineTo(W - 64, 307);
    ctx.stroke();

    ctx.fillStyle = '#18181A';
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    ctx.fillText(`WEEKLY RESET · ${weekStartKey} → ${weekEndKey}`, 118, 114);

    ctx.font = '800 66px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`${userName}'s Week`, 118, 166);
    ctx.restore();

    // 2x2 Chunky KPI Blocks
    const kpis = [
      {
        label: 'TASKS COMPLETED',
        value: `${tasksCompleted}/${tasksTotal}`,
        sub: `${tasksTotal > 0 ? Math.round((tasksCompleted / tasksTotal) * 100) : 0}% completion`,
        bg: '#B9F27C',
      },
      {
        label: 'DEEP FOCUS',
        value: formatDurationFull(focusMinutes),
        sub: 'logged in Focus',
        bg: '#80EFE6',
      },
      {
        label: 'DAILY HABITS',
        value: `${habitsHitPercent}%`,
        sub: '7-day consistency',
        bg: '#B4A4FF',
      },
      {
        label: 'DREAM VAULTS',
        value: formatCurrency(dreamSaved, currency, 0),
        sub: 'earmarked this week',
        bg: '#FF94C2',
      },
    ];

    const colW = (W - 236 - 32) / 2;
    const rowH = 210;
    kpis.forEach((k, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 118 + col * (colW + 32);
      const y = 368 + row * (rowH + 32);
      drawNeoRect(ctx, x, y, colW, rowH, k.bg, '#18181A', shadow, 9, 4);

      ctx.fillStyle = 'rgba(24,24,26,0.75)';
      ctx.font = '800 20px "JetBrains Mono", monospace';
      ctx.textBaseline = 'top';
      ctx.fillText(k.label, x + 28, y + 26);

      ctx.fillStyle = '#18181A';
      ctx.font = '800 54px "JetBrains Mono", monospace';
      ctx.fillText(k.value, x + 28, y + 66);

      ctx.fillStyle = 'rgba(24,24,26,0.78)';
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(k.sub, x + 28, y + 148);
    });

    // Next Week's Intention Quote Card
    const quoteY = 864;
    drawNeoRect(
      ctx,
      118,
      quoteY,
      W - 236,
      268,
      theme === 'dark' ? '#25252E' : '#FAF7F0',
      border,
      shadow,
      9,
      4
    );

    ctx.fillStyle = mutedInk;
    ctx.font = '800 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'top';
    ctx.fillText("NEXT WEEK'S INTENTION", 154, quoteY + 30);

    ctx.fillStyle = ink;
    ctx.font = '800 38px "Plus Jakarta Sans", sans-serif';
    const quoteText = intention.trim()
      ? `“${intention.trim()}”`
      : '“Stay focused, protect deep mornings, and keep moving.”';
    const qLines = wrapText(ctx, quoteText, W - 308, 3);
    qLines.forEach((line, i) => {
      ctx.fillText(line, 154, quoteY + 82 + i * 52);
    });

    // Footer
    ctx.fillStyle = mutedInk;
    ctx.font = '700 22px "JetBrains Mono", monospace';
    ctx.textBaseline = 'bottom';
    ctx.fillText('SUNDAY RESET SNAPSHOT', 118, H - 122);

    ctx.textAlign = 'right';
    ctx.fillStyle = ink;
    ctx.font = '800 24px "JetBrains Mono", monospace';
    ctx.fillText('LUMEN · PLANNER', W - 118, H - 122);
    ctx.textAlign = 'left';
  }

  return canvas.toDataURL('image/png');
}
