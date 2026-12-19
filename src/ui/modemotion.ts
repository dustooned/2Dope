/**
 * The tools arriving after a mode switch (docs/DRAW-ENTRY-MOTION-2026-11-29.md, beat 3): tool
 * bubbles and the top bar's tool groups fade in and rise a little, one after another (at most 8
 * staggered). Old tools go at once, so nothing that belongs to the last mode can be tapped. Only
 * opacity and transform move, in CSS; reduced motion and any touch, wheel or key end it at once.
 */
import type { Workspace } from '../core/workspace';

const ARRIVING = '.bub-tools > *, .topbar .tb-right > .group';
const STAGGER_CAP = 8;
/** Draw, Animate and Timing look at the same page. */
const onPage = (w: Workspace) => w === 'draw' || w === 'animate' || w === 'time';

export function modeArrival(start: Workspace, reduceMotion: () => boolean): (w: Workspace) => void {
  const body = document.body;
  let last: Workspace = start;
  let timer = 0;
  const end = () => { body.classList.remove('mode-arrive', 'mode-arrive-quick'); clearTimeout(timer); };
  window.addEventListener('pointerdown', end, true);
  window.addEventListener('wheel', end, { capture: true, passive: true });
  window.addEventListener('keydown', end, true);
  return (w) => {
    const prev = last;
    last = w;
    end();
    if (prev === w || reduceMotion()) return;
    // Draw, Animate and Timing share one page: only the chrome changes, so it is quicker
    body.classList.toggle('mode-arrive-quick', onPage(prev) && onPage(w));
    let i = 0;
    for (const item of document.querySelectorAll<HTMLElement>(ARRIVING)) {
      if (!item.getClientRects().length) continue;
      item.style.setProperty('--arrive-i', String(Math.min(i++, STAGGER_CAP - 1)));
    }
    void body.offsetWidth; // restart the animation when switching again quickly
    body.classList.add('mode-arrive');
    timer = window.setTimeout(end, 420);
  };
}
