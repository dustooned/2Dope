import { scrollCue } from '../core/scrollcue';

/**
 * Rows that scroll sideways fade at the end that hides something. Rows with their own button pinned
 * to the end (the painting tool bar and bottom bar) are left out: the pinned button already shows it.
 */
const ROWS = '.bub-ctx, .bub-modes, .bub-tools, .flip-actions, .mrowbar, .strip-row, .story-controls';
const PINNED = '[data-tool-key=more]';

export function startScrollCues(): void {
  let queued = 0;
  const mark = (row: Element) => {
    const pinned = row.matches('.bub-tools') && row.querySelector(PINNED) !== null;
    const cue = pinned ? { left: false, right: false } : scrollCue(row.scrollLeft, row.clientWidth, row.scrollWidth);
    // only touch the class list on a change, or the observer below would call this forever
    for (const [name, on] of [['more-left', cue.left], ['more-right', cue.right]] as const) {
      if (row.classList.contains(name) !== on) row.classList.toggle(name, on);
    }
  };
  const update = () => { queued = 0; document.querySelectorAll(ROWS).forEach(mark); };
  // a timer, not a frame: playback changes text constantly and this need not keep up with it
  const later = () => { queued ||= window.setTimeout(update, 120); };
  new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
  window.addEventListener('resize', later);
  document.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.matches(ROWS)) mark(e.target); }, true);
  later();
}
