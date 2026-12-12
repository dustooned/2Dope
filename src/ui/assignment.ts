import type { App } from '../app';
import { assignmentProgress, type Assignment } from '../core/assignment';
import { decorate } from './icons';
import { el } from './dom';

interface Hooks { beforeOpen(): void; handIn(): void }
type Entry = { button: HTMLButtonElement; badge: boolean };

/**
 * The project's assignment: a first-open card, then a checklist panel the student reaches from
 * every interface style. Ticks change project metadata only (saved, never an Undo step).
 */
export class AssignmentUI {
  private panel: HTMLElement | null = null;
  private trigger: HTMLElement | null = null;
  private readonly entries: Entry[] = [];
  private introTimer = 0;
  constructor(private app: App, private stage: HTMLElement, private hooks: Hooks) {
    const project = app.onProjectLoaded; app.onProjectLoaded = () => { project(); this.close(); this.refresh(); this.scheduleIntro(); };
    const stroke = app.onStrokeState; app.onStrokeState = active => { stroke(active); if (active) this.close(); };
    document.addEventListener('pointerdown', e => {
      const t = e.target as Node;
      if (this.panel && !this.panel.contains(t) && !this.entries.some(x => x.button.contains(t))) this.close();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && this.panel) { e.stopPropagation(); this.close(true); } }, true);
    this.refresh(); this.scheduleIntro();
  }
  get assignment(): Assignment | undefined { return this.app.project.assignment; }
  get isOpen(): boolean { return !!this.panel; }

  /** A button that opens the panel; hidden while the project has no assignment. */
  entry(className: string, badge = true): HTMLButtonElement {
    const b = el('button', { type: 'button', class: `assignment-entry ${className}`, 'aria-haspopup': 'dialog', 'aria-expanded': 'false' });
    b.onclick = () => this.toggle(b);
    this.register(b, badge); return b;
  }
  /** Keep an existing button (such as the menu item) in step with the assignment. */
  register(button: HTMLButtonElement, badge = false): void { this.entries.push({ button, badge }); this.refresh(); }

  refresh(): void {
    const a = this.assignment, p = a ? assignmentProgress(a) : { done: 0, total: 0 };
    const label = a ? `Assignment: ${a.title}. ${p.done} of ${p.total} steps done` : 'Assignment';
    for (const { button, badge } of this.entries) {
      button.hidden = !a;
      if (!badge) continue;
      button.setAttribute('aria-label', label); button.title = label;
      const count = el('span', { class: 'assignment-count' }, `${p.done}/${p.total}`);
      button.replaceChildren(el('span', { class: 'lbl' }, 'Assignment'), count);
      decorate(button, 'task');
      button.classList.toggle('assignment-complete', !!a && p.total > 0 && p.done === p.total);
    }
  }

  toggle(trigger?: HTMLElement): void { if (this.panel && (!trigger || this.trigger === trigger)) this.close(true); else this.show(trigger); }

  show(trigger?: HTMLElement, intro = false): void {
    const a = this.assignment; if (!a) return;
    if (this.app.strokeActive || this.app.adjusting || this.app.gradEditing) return;
    this.close(); this.hooks.beforeOpen();
    this.trigger = trigger ?? null; trigger?.setAttribute('aria-expanded', 'true');
    const p = el('section', { class: `assignment-panel${intro ? ' assignment-intro' : ''}`, role: 'dialog', 'aria-labelledby': 'assignment-title' });
    p.addEventListener('keydown', e => e.stopPropagation()); p.addEventListener('keyup', e => e.stopPropagation());
    this.panel = p; this.stage.append(p);
    this.render(intro);
  }

  close(focus = false): void {
    clearTimeout(this.introTimer);
    this.panel?.remove(); this.panel = null;
    this.trigger?.setAttribute('aria-expanded', 'false');
    if (focus && this.trigger?.isConnected) this.trigger.focus();
    this.trigger = null;
  }

  private scheduleIntro(): void {
    clearTimeout(this.introTimer);
    if (!this.assignment || this.assignment.started) return;
    // Let the workspace settle; never cover an open dialog (New, Projects, a restore prompt).
    this.introTimer = window.setTimeout(() => {
      if (this.assignment && !this.assignment.started && !this.panel && !document.querySelector('dialog[open]') && !this.app.strokeActive) this.show(undefined, true);
    }, 350);
  }

  private start(): void {
    const a = this.assignment; if (!a || a.started) return;
    a.started = true; this.app.onDocChanged();
  }

  private render(intro: boolean): void {
    const a = this.assignment, p = this.panel; if (!a || !p) return;
    const head = el('header', { class: 'assignment-head' });
    const close = el('button', { type: 'button', class: 'assignment-close', 'aria-label': 'Close assignment', title: 'Close assignment' }, 'Close'); decorate(close, 'close');
    close.onclick = () => { if (intro) this.start(); this.close(true); };
    const titles = el('div', { class: 'assignment-titles' });
    titles.append(el('small', { class: 'assignment-eyebrow' }, 'Assignment'), el('h3', { id: 'assignment-title' }, a.title));
    head.append(titles, close); p.replaceChildren(head);
    if (a.firstAction) {
      const first = el('p', { class: 'assignment-first' }); first.append(el('strong', {}, 'First step: '), a.firstAction); p.append(first);
    }
    if (intro) {
      if (a.brief) p.append(...briefParagraphs(a.brief));
      const actions = el('div', { class: 'assignment-actions' });
      const go = el('button', { type: 'button', class: 'assignment-start' }, 'Start'); decorate(go, 'brush');
      go.onclick = () => { this.start(); this.close(); this.app.focusCanvas?.(); };
      const list = el('button', { type: 'button' }, 'See the checklist'); decorate(list, 'task');
      list.onclick = () => { this.start(); this.panel?.classList.remove('assignment-intro'); this.render(false); };
      actions.append(go, list); p.append(actions);
      go.focus(); return;
    }
    if (a.brief) {
      const brief = el('details', { class: 'assignment-brief-box' }); brief.append(el('summary', {}, 'Brief'), ...briefParagraphs(a.brief)); p.append(brief);
    }
    const progress = el('div', { class: 'assignment-progress', role: 'status' });
    const bar = el('span', { class: 'assignment-bar' }), fill = el('span');
    bar.append(fill); progress.append(bar, el('span', { class: 'assignment-progress-text' }));
    const list = el('ul', { class: 'assignment-list', 'aria-label': 'Checklist' });
    const sync = () => {
      const { done, total } = assignmentProgress(a);
      fill.style.width = total ? `${Math.round(done / total * 100)}%` : '0';
      progress.lastElementChild!.textContent = total && done === total ? 'Every step is ticked. Ready to hand in.' : `${done} of ${total} steps done`;
      p.classList.toggle('assignment-all-done', total > 0 && done === total);
      this.refresh();
    };
    for (const item of a.checklist) {
      const li = el('li'), label = el('label'), box = el('input', { type: 'checkbox' });
      box.checked = item.done;
      box.onchange = () => { item.done = box.checked; a.started = true; li.classList.toggle('done', item.done); this.app.onDocChanged(); sync(); };
      li.classList.toggle('done', item.done);
      label.append(box, el('span', {}, item.text)); li.append(label); list.append(li);
    }
    const hand = el('button', { type: 'button', class: 'assignment-handin' }, 'Hand in…'); decorate(hand, 'export');
    hand.onclick = () => { this.close(); this.hooks.handIn(); };
    p.append(progress, list, hand); sync();
    (list.querySelector('input') ?? hand).focus();
  }
}

/** One paragraph per line of the brief; a leading "See it:", "Try it:" or "Check it:" is set in bold. Text only. */
function briefParagraphs(brief: string): HTMLElement[] {
  return brief.split('\n').filter(line => line.trim()).map(line => {
    const para = el('p', { class: 'assignment-brief' }), m = /^(See it|Try it|Check it):\s*/.exec(line);
    if (m) para.append(el('strong', {}, `${m[1]}: `), line.slice(m[0].length)); else para.append(line);
    return para;
  });
}
