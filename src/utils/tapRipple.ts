import type React from 'react';

/**
 * Spawns a fast circular tap ripple inside any relative overflow-hidden button/tab,
 * recreating the tactile press wave from the Lumen walkthrough video.
 */
export function spawnTapRipple(event: React.PointerEvent<HTMLElement>): void {
  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  const el = event.currentTarget;
  const computed = window.getComputedStyle(el);
  if (computed.position === 'static') {
    el.style.position = 'relative';
  }
  if (computed.overflow === 'visible') {
    el.style.overflow = 'hidden';
  }

  const rect = el.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x = event.clientX ? event.clientX - rect.left : rect.width / 2;
  const y = event.clientY ? event.clientY - rect.top : rect.height / 2;

  const dot = document.createElement('span');
  dot.className = 'lumen-ripple-dot';
  dot.style.width = `${size}px`;
  dot.style.height = `${size}px`;
  dot.style.left = `${x}px`;
  dot.style.top = `${y}px`;

  el.appendChild(dot);
  window.setTimeout(() => {
    dot.remove();
  }, 400);
}
