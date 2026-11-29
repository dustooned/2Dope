import type { App } from '../app';
import { autoHideMode, autoHideState } from '../core/autohide';
import { isPaintingWorkspace } from '../core/workspace';

/** Panels and menus that must not vanish while they are open. */
const OPEN = 'dialog[open], [role="dialog"], #menu:not([hidden]), .ctxmenu, .bub-tool-drawer:not([hidden]), .bub-levelmenu:not([hidden]), .canvas-view-pop:not([hidden])';
/** Controls that stay on screen while auto-hidden, so a tap on them acts at once. */
const STAYS = '#dock, #menu, #toasts, dialog';

/**
 * Watches input and hides the interface (body.ui-auto-hidden) by the rules in core/autohide.ts.
 * It never touches Hide interface (app.uiHidden), the layout, the project or History.
 */
export class AutoHider {
  private lastInputAt = performance.now();
  /** Pointers whose first touch only brought the interface back: nothing else sees them. */
  private readonly revealing = new Set<number>();
  private readonly off: (() => void)[] = [];

  constructor(private readonly app: App) {
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, fn, true);
      this.off.push(() => window.removeEventListener(type, fn, true));
    };
    on('pointerdown', (e) => {
      const stays = e.target instanceof Element && e.target.closest(STAYS);
      const reveals = this.app.autoHidden && autoHideMode(this.app.autoHide).mode === 'pause' && !stays;
      this.touched();
      if (reveals || this.revealing.size) {
        this.revealing.add(e.pointerId);
        this.swallow(e);
        this.show(false);
      }
    });
    on('pointermove', (e) => {
      if (this.revealing.has(e.pointerId)) this.swallow(e);
      // a mouse resting over a control keeps it there; hovering the canvas does not
      else if (e.buttons || (!this.app.autoHidden && !(e.target instanceof HTMLCanvasElement))) this.touched();
    });
    const lift = (e: PointerEvent) => {
      if (this.revealing.delete(e.pointerId)) this.swallow(e);
      this.touched();
    };
    on('pointerup', lift);
    on('pointercancel', lift);
    on('contextmenu', (e) => { if (this.revealing.size) this.swallow(e); });
    on('keydown', (e) => {
      if (this.app.autoHidden && e.key === 'Escape') { this.swallow(e); this.show(false); }
      this.touched();
    });
    on('input', () => this.touched());
    // a lift the page never hears about must not keep swallowing later touches
    on('blur', () => this.revealing.clear());
    const timer = window.setInterval(() => this.update(), 100);
    this.off.push(() => window.clearInterval(timer));
  }

  /** Apply the rules now. */
  update(): void {
    const app = this.app, { mode, delayMs } = autoHideMode(app.autoHide);
    if (mode === 'off') { this.show(false); return; }
    const busy = this.busy(), now = performance.now();
    // leaving a panel or an edit starts the wait afresh
    if (busy) this.lastInputAt = now;
    this.show(autoHideState({ mode, delayMs, penDown: app.penDown, lastInputAt: this.lastInputAt, now, manuallyHidden: app.uiHidden, busy }).hidden);
  }

  stop(): void {
    for (const f of this.off.splice(0)) f();
    this.revealing.clear();
    this.show(false);
  }

  private busy(): boolean {
    const app = this.app, body = document.body.classList;
    // (Hide interface counts too: showing it again starts the wait afresh)
    if (!isPaintingWorkspace(app.workspace) || app.playing || app.uiHidden) return true;
    if (body.contains('quick') || body.contains('gallery-open') || body.contains('share-open')) return true;
    if (app.transforming || app.adjusting || app.pointEditing || app.arrangingAssets || app.gradEditing || app.guideEdit || app.lettering || app.eyedropArmed) return true;
    if (app.tool === 'fill' && app.fillMode === 'lasso') return true;
    // keyboard focus on a control (not the canvas): hiding it would drop the focus
    const focus = document.activeElement;
    if (focus && focus !== document.body && !(focus instanceof HTMLCanvasElement) && focus.matches(':focus-visible')) return true;
    return [...document.querySelectorAll(OPEN)].some((e) => e.getClientRects().length > 0);
  }

  private show(hidden: boolean): void {
    if (hidden === this.app.autoHidden) return;
    this.app.autoHidden = hidden;
    document.body.classList.toggle('ui-auto-hidden', hidden);
  }

  private touched(): void {
    this.lastInputAt = performance.now();
    // "While the pen is down" follows the stroke at once rather than on the next tick
    if (this.app.autoHide === 'pen') queueMicrotask(() => this.update());
  }

  private swallow(e: Event): void {
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}
