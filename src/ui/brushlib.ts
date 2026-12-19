import type { ImportedBrush, ImportedTip } from '../io/brushimport';
import { loadGrain, loadTip } from '../brush/raster';
import { loadBrushes, saveBrushes } from '../io/brushstore';
import type { App } from '../app';
import { cloneBrush, PRESETS, type BrushSettings, type Dynamic } from '../core/brush';
import { addSet, allCategories, categoryOf, forget, isBuiltIn, moveTo, readBrush, readSets, removeSet, renamedIn, renameSet, uniqueName, GRAIN_DATA_LIMIT, TIP_DATA_LIMIT, type BrushCategory, type BrushSets } from '../core/brushlib';
import type { StrokePoint, StrokeRecord } from '../core/stroke';
import { strokeLength } from '../core/stroke';
import { dabsForStroke } from '../brush/dabs';
import { RasterEngine } from '../brush/raster';
import { drawVectorStroke } from '../brush/vector';
import { attachContextMenu } from './contextmenu';
import { askText, confirmBox } from './dialogs';
import { decorate, iconSvg } from './icons';
import { el } from './dom';

const MINE_KEY = '2dope.brushes.mine';
const CAT_KEY = '2dope.brushes.category';
/** Your brush collections and which brushes are in them. */
const SETS_KEY = '2dope.brushes.sets';
const RECENT = '$recent', FAVORITES = '$favorites';
const PW = 220;
const PH = 54;

/**
 * The brush library: categories on the left, brushes as cards with a
 * live stroke preview on the right. Tap a card to draw with it; double-tap to open all its
 * settings (the Brush Studio). Save the brush you tuned into My brushes; hold a card to
 * duplicate, rename, delete, or move or copy it to a collection. Make your own collections (＋ New)
 * and drag a brush sideways onto one to move it there (a built-in brush is copied). Opens by
 * tapping the active Brush / Vector / Eraser tool again.
 */
export class BrushLibrary {
  private readonly root = el('div', { class: 'brushlib', role: 'dialog', 'aria-label': 'Brush library', hidden: '' });
  private readonly cats = el('div', { class: 'bl-cats' });
  private readonly list = el('div', { class: 'bl-list', role: 'listbox', 'aria-label': 'Brushes' });
  private readonly previewBrushes = new WeakMap<HTMLCanvasElement, BrushSettings>();
  private readonly previewObserver = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (!isIntersecting || !(target instanceof HTMLCanvasElement)) continue;
      this.previewObserver.unobserve(target);
      const brush = this.previewBrushes.get(target);
      if (!brush) continue;
      void Promise.all([brush.tipImage && loadTip(brush.tipImage), brush.dual?.tipImage && loadTip(brush.dual.tipImage), brush.grainImage && loadGrain(brush.grainImage)]).then(() => {
        if (this.open && target.isConnected) this.drawPreview(target, brush);
      });
    }
  }, { root: this.list, rootMargin: '100px' });
  private anchor: HTMLElement | null = null;
  private anchorParent: HTMLElement | null = null;
  private anchorLabel: string | null = null;
  private readonly done = el('button', { type: 'button', class: 'bl-done', 'aria-label': 'Done choosing brush', title: 'Keep this brush and return to drawing' }, 'Done');
  private readonly current = el('span', { class: 'bl-current', role: 'status', 'aria-label': 'Current brush and painting target' });
  private readonly favorite = el('button', { type: 'button', class: 'bl-favorite', 'aria-label': 'Favorite current brush', 'aria-pressed': 'false' }, 'Favorite');
  private cancelDrag = () => {};
  private cat: BrushCategory;
  private mine: BrushSettings[];
  private sets: BrushSets = (() => { try { return readSets(JSON.parse(localStorage.getItem(SETS_KEY) ?? 'null')); } catch { return readSets(null); } })();
  /** The click after a drag does not also pick the brush. */
  private dragged = false;
  private readonly engine = new RasterEngine(PW, PH);
  private lastTap = { name: '', at: 0 };

  constructor(
    private readonly app: App,
    private readonly openStudio: () => void,
  ) {
    this.mine = this.loadMine();
    // My brushes live in IndexedDB (picture tips are too big for localStorage); older lists move over
    void loadBrushes()
      .then((list) => {
        if (list) {
          this.mine = this.readList(list);
          this.render();
        } else if (this.mine.length) this.saveMine();
      })
      .catch(() => { /* localStorage stays the store */ });
    let c: BrushCategory = categoryOf(app.brush.name, this.mine, this.sets);
    try {
      const saved = localStorage.getItem(CAT_KEY);
      if (this.categories().some((x) => x.id === saved)) c = saved as BrushCategory;
    } catch {
      // default category
    }
    this.cat = c;
    const head = el('div', { class: 'bl-head' });
    const identity = el('div', { class: 'bl-identity' });
    identity.append(el('span', { class: 'bl-title' }, 'Brushes'), this.current);
    decorate(this.done, 'check');
    this.done.addEventListener('click', () => this.close(true));
    decorate(this.favorite, 'favorite');
    this.favorite.addEventListener('click', () => this.toggleFavorite(this.app.brush.name));
    head.append(identity, this.favorite, this.done);
    const actions = el('div', { class: 'bl-actions' });
    const save = el('button', { type: 'button', class: 'primary', title: 'Save the brush you are using (with your changes) into My brushes' }, 'Save brush');
    decorate(save, 'plus');
    save.addEventListener('click', () => void this.saveCurrent());
    const studio = el('button', { type: 'button', title: 'Every setting of this brush (Brush Studio)' }, 'Studio');
    decorate(studio, 'gear');
    studio.addEventListener('click', () => {
      this.close();
      this.openStudio();
    });
    // Procreate (.brushset, .brush) and Photoshop (.abr) brushes; no accept filter, since iPad
    // Safari greys out file types it does not know
    const picker = el('input', { type: 'file', multiple: '', hidden: '' });
    picker.addEventListener('change', () => {
      const files = [...(picker.files ?? [])];
      picker.value = '';
      if (files.length) {
        imp.disabled = true;
        void this.importFiles(files).finally(() => { imp.disabled = false; });
      }
    });
    const imp = el('button', { type: 'button', title: 'Bring in brushes from Procreate (.brushset, .brush) or Photoshop (.abr)' }, 'Import');
    decorate(imp, 'import');
    imp.addEventListener('click', () => picker.click());
    actions.append(imp, studio, save, picker);
    const main = el('div', { class: 'bl-main' });
    main.append(this.cats, this.list);
    this.root.append(head, actions, main, el('p', { class: 'hint bl-hint' }, 'Tap to choose · Done to draw · double-tap for Studio · hold for more'));
    document.body.append(this.root);

    attachContextMenu(this.list, ({ target }) => {
      const card = (target as HTMLElement).closest<HTMLElement>('[data-name]');
      if (!card) return null;
      const name = card.dataset.name!;
      const b = this.find(name);
      if (!b) return null;
      const own = !isBuiltIn(name);
      const here = categoryOf(name, this.mine, this.sets);
      // where a brush can go: My brushes and your collections
      const places = allCategories(this.sets).filter((c) => c.own || c.id === 'mine');
      return [
        { label: 'Use this brush', run: () => this.use(b) },
        { label: 'Open in Studio', run: () => this.studio(b) },
        { label: this.app.brushPreferences.favorites.includes(name) ? 'Remove from Favorites' : 'Add to Favorites', run: () => this.toggleFavorite(name, true) },
        { label: 'Duplicate', run: () => this.add({ ...cloneBrush(b), name: uniqueName(`${name} copy`, this.names()) }) },
        ...(own && places.length > 1 ? [{ title: 'Move to' }, { chips: places.filter((c) => c.id !== here).map((c) => ({ label: c.label, run: () => this.moveBrush(name, c.id) })) }] : []),
        { title: 'Copy to' },
        { chips: [...places.map((c) => ({ label: c.label, run: () => this.copyBrush(b, c.id) })), { label: '\uff0b New collection', run: () => void this.newSet([b], true) }] },
        ...(own ? [{ sep: true as const }, { label: 'Rename…', run: () => void this.rename(b) }, { label: 'Delete', run: () => void this.remove(b), danger: true }] : []),
      ];
    });
    this.wireDrag();
    // one Tab stop for the collections; the arrows, Home and End change collection
    this.cats.addEventListener('keydown', (e) => {
      const tabs = [...this.cats.querySelectorAll<HTMLElement>('[data-cat]')], at = tabs.indexOf(e.target as HTMLElement);
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
      if (at < 0 || (!step && e.key !== 'Home' && e.key !== 'End')) return;
      e.preventDefault(); e.stopPropagation();
      tabs[e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (at + step + tabs.length) % tabs.length]!.click();
      this.cats.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
    });
    attachContextMenu(this.cats, ({ target }) => {
      const t = (target as HTMLElement).closest<HTMLElement>('[data-cat]');
      return t && t.dataset.own === '1' ? this.setMenu(t.dataset.cat!) : null;
    });
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (this.root.hidden) return;
        const t = e.target as Node;
        if (this.root.contains(t) || this.currentAnchor()?.contains(t) || (t as HTMLElement).closest?.('.ctxmenu, dialog')) return;
        this.close();
      },
      true,
    );
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || this.root.hidden || document.querySelector('dialog[open], .ctxmenu')) return;
      e.preventDefault(); e.stopPropagation(); this.close(true);
    }, true);
    window.addEventListener('resize', () => this.place());
    new ResizeObserver(() => this.place()).observe(this.root);
  }

  get open(): boolean {
    return !this.root.hidden;
  }

  toggle(anchor: HTMLElement): void {
    if (this.open) return this.close(true);
    this.anchor = anchor;
    this.anchorParent = anchor.parentElement;
    this.anchorLabel = anchor.getAttribute('aria-label');
    this.root.hidden = false;
    this.render();
    this.place();
    this.done.focus({ preventScroll: true });
  }

  close(returnToCanvas = false): void {
    this.previewObserver.disconnect();
    this.cancelDrag();
    this.dragged = false;
    this.lastTap = { name: '', at: 0 };
    this.root.hidden = true;
    if (returnToCanvas) this.app.focusCanvas();
  }

  /** Every brush: the built-in ones, then yours. */
  all(): BrushSettings[] {
    return [...PRESETS, ...this.mine];
  }

  private names(): string[] {
    return this.all().map((b) => b.name);
  }

  private find(name: string): BrushSettings | undefined {
    return this.all().find((b) => b.name === name);
  }

  private readList(raw: unknown[]): BrushSettings[] {
    const out: BrushSettings[] = [];
    for (const r of raw) {
      const b = readBrush(r);
      if (b && !isBuiltIn(b.name) && !out.some((x) => x.name === b.name)) out.push(b);
    }
    return out.slice(0, MINE_MAX);
  }

  private loadMine(): BrushSettings[] {
    try {
      const raw = JSON.parse(localStorage.getItem(MINE_KEY) ?? '[]') as unknown[];
      return this.readList(Array.isArray(raw) ? raw : []);
    } catch {
      return [];
    }
  }

  private saveMine(): void {
    const list = this.mine;
    void saveBrushes(list)
      .then(() => {
        // saved in IndexedDB: the old copy no longer takes localStorage space
        try { localStorage.removeItem(MINE_KEY); } catch { /* fine */ }
      })
      .catch(() => {
        try {
          localStorage.setItem(MINE_KEY, JSON.stringify(list));
        } catch {
          this.app.onNotice?.('Could not save your brushes on this device (storage is full or blocked).');
        }
      });
  }

  private use(b: BrushSettings): void {
    this.app.setBrush(cloneBrush(b));
    this.render();
  }

  private toggleFavorite(name: string, returnToCard = false): void {
    this.app.toggleBrushFavorite(name);
    this.lastTap = { name: '', at: 0 };
    this.render();
    if (returnToCard) {
      const card = [...this.list.querySelectorAll<HTMLElement>('[data-name]')].find(e => e.dataset.name === name);
      (card ?? this.cats.querySelector<HTMLElement>('[aria-selected="true"]'))?.focus({ preventScroll: true });
    }
  }

  private categories(): { id: string; label: string; own: boolean }[] {
    return [{ id: RECENT, label: 'Recent', own: false }, { id: FAVORITES, label: 'Favorites', own: false }, ...allCategories(this.sets)];
  }

  private brushesIn(cat: string): BrushSettings[] {
    if (cat === RECENT || cat === FAVORITES) {
      const names = cat === RECENT ? this.app.brushPreferences.recent : this.app.brushPreferences.favorites;
      return names.map(n => this.find(n)).filter((b): b is BrushSettings => !!b);
    }
    return this.all().filter(b => categoryOf(b.name, this.mine, this.sets) === cat);
  }

  private studio(b: BrushSettings): void {
    this.use(b);
    this.close();
    this.openStudio();
  }

  /** Brushes from other apps into My brushes: tips and grains become small pictures. */
  private async importFiles(files: File[]): Promise<void> {
    let added = 0, round = 0, grained = 0, failed = 0, full = 0;
    const names: string[] = [];
    let lastSet: string | null = null;
    // the brush readers load on first import, not with the app
    let reader: typeof import('../io/brushimport');
    try { reader = await import('../io/brushimport'); }
    catch { this.app.onNotice?.('Brush import could not load. Reload 2Dope and try again.'); return; }
    const { BrushImportError, readBrushFile, readProcreateBrushes } = reader;
    for (const f of files) {
      const before = names.length;
      try {
        this.app.onNotice?.(`Importing ${f.name}…`);
        const head = new Uint8Array(await f.slice(0, 2).arrayBuffer());
        const procreate = /\.(brushset|brush|zip)$/i.test(f.name) || (!/\.abr$/i.test(f.name) && head[0] === 0x50 && head[1] === 0x4b);
        const fileLimit = procreate ? 1024 : 256;
        if (f.size > fileLimit * 1024 * 1024) throw new BrushImportError(`${f.name} exceeds the ${fileLimit} MB brush import limit.`);
        const found = procreate ? readProcreateBrushes(f, f.name) : await readBrushFile(new Uint8Array(await f.arrayBuffer()), f.name);
        for await (const ib of found) {
          if (this.mine.length >= MINE_MAX) { full++; break; }
          // a tip picture that will not decode: the brush still comes in, with the round tip
          const tip = ib.tip ? await picDataUrl(ib.tip, TIP_DATA_LIMIT, ib.tipInvert) : null;
          if (ib.tip && !tip) failed++;
          const grain = ib.grain ? await picDataUrl({ kind: 'png', bytes: ib.grain.bytes }, GRAIN_DATA_LIMIT, ib.grain.invert, ib.grain) : null;
          if (ib.grain && !grain) failed++;
          const b = importedBrush(ib, tip?.url ?? null, grain, this.names());
          // a combined brush: its second brush becomes the dual brush, with its own tip picture
          if (ib.dual) {
            const dualTip = ib.dual.tip ? await picDataUrl(ib.dual.tip, TIP_DATA_LIMIT, ib.dual.tipInvert) : null;
            b.dual = dualOf(ib, ib.dual, dualTip?.url ?? null);
          }
          // the debug report: every archive key is mapped or listed as not supported, with why
          if (ib.report) console.debug(`[brush import] ${b.name}`, ib.report);
          this.mine = [...this.mine, b];
          names.push(b.name);
          added++;
          if (!tip) round++;
          if (grain) grained++;
        }
      } catch (e) {
        this.app.onNotice?.(e instanceof BrushImportError ? e.message : `${f.name} could not be read as a brush file.`);
      }
      // a brush set (several brushes in one file) gets a collection named after the file
      const got = names.slice(before);
      if (got.length > 1) {
        const id = `set${Date.now().toString(36)}${before}`;
        this.setSets(moveTo(addSet(this.sets, f.name.replace(/\.[a-z0-9]+$/i, ''), id), got, id));
        lastSet = id;
      }
    }
    if (!added) return;
    this.saveMine();
    this.cat = lastSet ?? 'mine';
    this.render();
    const bits = [round ? `${round} with the round tip` : '', grained ? `${grained} with their grain` : '', failed ? `${failed} tip or grain image${failed === 1 ? '' : 's'} could not be read` : '', full ? 'My brushes is full' : ''].filter(Boolean);
    this.app.onNotice?.(`${added} brush${added === 1 ? '' : 'es'} added to My brushes${bits.length ? ` (${bits.join(', ')})` : ''}. Imported settings are approximate; Procreate wet rendering is not reproduced. Try Watercolor → Carry wet paint for reactive colour pickup. Combined brushes use Normal layering.`);
  }

  private add(b: BrushSettings, into: BrushCategory = this.sets.sets.some((s) => s.id === this.cat) ? this.cat : 'mine'): void {
    this.mine = [...this.mine, b];
    this.saveMine();
    if (into !== 'mine') this.setSets(moveTo(this.sets, [b.name], into));
    this.cat = into;
    this.use(b);
  }

  private setSets(s: BrushSets): void {
    this.sets = s;
    try { localStorage.setItem(SETS_KEY, JSON.stringify(s)); } catch { /* not remembered */ }
  }

  /** Move one of your brushes to a collection (or back to My brushes). */
  private moveBrush(name: string, to: BrushCategory): void {
    this.setSets(moveTo(this.sets, [name], to));
    this.render();
    this.app.onNotice?.(`Moved \u201c${name}\u201d to ${allCategories(this.sets).find((c) => c.id === to)?.label ?? 'My brushes'}.`);
  }

  /** A copy of a brush (yours or built in) in a collection. */
  private copyBrush(b: BrushSettings, to: BrushCategory): void {
    const copy = { ...cloneBrush(b), name: uniqueName(isBuiltIn(b.name) ? b.name : `${b.name} copy`, this.names()) };
    this.mine = [...this.mine, copy];
    this.saveMine();
    this.setSets(moveTo(this.sets, [copy.name], to));
    this.render();
    this.app.onNotice?.(`Copied to ${allCategories(this.sets).find((c) => c.id === to)?.label ?? 'My brushes'} as \u201c${copy.name}\u201d.`);
  }

  /** A new collection; with brushes, they go in (copied when `copy`, or when built in). */
  private async newSet(brushes: BrushSettings[] = [], copy = false): Promise<void> {
    const name = await askText('New collection', 'My brushes 2', 'Make it');
    if (name === null) return;
    const id = `set${Date.now().toString(36)}`;
    this.setSets(addSet(this.sets, name, id));
    for (const b of brushes) {
      if (copy || isBuiltIn(b.name)) this.copyBrush(b, id);
      else this.setSets(moveTo(this.sets, [b.name], id));
    }
    this.cat = id;
    this.render();
  }

  /** The menu of one of your collections: rename or delete it. */
  private setMenu(id: string): import('./contextmenu').CtxItem[] | null {
    const s = this.sets.sets.find((x) => x.id === id);
    if (!s) return null;
    return [
      { title: s.name },
      { label: 'Rename…', run: async () => { const n = await askText('Rename collection', s.name, 'Rename'); if (n !== null) { this.setSets(renameSet(this.sets, id, n)); this.render(); } } },
      { label: 'Delete collection (its brushes go to My brushes)', danger: true, run: async () => {
        if (!(await confirmBox(`Delete the collection \u201c${s.name}\u201d?`, 'Its brushes are kept: they go back to My brushes.', 'Delete', true))) return;
        this.setSets(removeSet(this.sets, id));
        if (this.cat === id) this.cat = 'mine';
        this.render();
      } },
    ];
  }

  /**
   * Drag a brush card sideways onto a collection: yours move, built-in ones are copied. A mostly
   * up-and-down move is the list scrolling, so it is left alone.
   */
  private wireDrag(): void {
    let s: { x: number; y: number; id: number; name: string; card: HTMLElement } | null = null;
    let ghost: HTMLElement | null = null;
    let over: HTMLElement | null = null;
    const end = () => {
      const id = s?.id;
      ghost?.remove();
      ghost = null;
      over?.classList.remove('drop');
      over = null;
      s = null;
      if (id !== undefined && this.list.hasPointerCapture(id)) this.list.releasePointerCapture(id);
    };
    this.cancelDrag = end;
    this.list.addEventListener('pointerdown', (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>('.bl-card');
      if (!card || e.button > 0) return;
      s = { x: e.clientX, y: e.clientY, id: e.pointerId, name: card.dataset.name!, card };
      this.dragged = false;
    });
    this.list.addEventListener('pointermove', (e) => {
      if (!s || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!ghost) {
        if (Math.abs(dx) < 14 || Math.abs(dx) < Math.abs(dy) * 1.2) { if (Math.abs(dy) > 14) end(); return; }
        ghost = s.card.cloneNode(true) as HTMLElement;
        ghost.classList.add('bl-ghost');
        document.body.append(ghost);
        try { this.list.setPointerCapture(e.pointerId); } catch { /* synthetic */ }
        this.dragged = true;
      }
      ghost.style.left = `${e.clientX - 40}px`;
      ghost.style.top = `${e.clientY - 20}px`;
      ghost.hidden = true;
      const t = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-cat]') ?? null;
      ghost.hidden = false;
      const ok = !!t && (t.dataset.own === '1' || t.dataset.cat === 'mine');
      if (over !== t) { over?.classList.remove('drop'); over = ok ? t : null; over?.classList.add('drop'); }
    });
    const up = (e: PointerEvent) => {
      if (!s || e.pointerId !== s.id) return;
      const name = s.name, target = over?.dataset.cat;
      const was = !!ghost;
      end();
      if (!was || !target) return;
      const b = this.find(name);
      if (!b) return;
      if (isBuiltIn(name)) this.copyBrush(b, target);
      else if (categoryOf(name, this.mine, this.sets) !== target) this.moveBrush(name, target);
    };
    this.list.addEventListener('pointerup', up);
    this.list.addEventListener('pointercancel', () => end());
    this.list.addEventListener('lostpointercapture', (e) => { if (s?.id === e.pointerId) end(); });
    // the click that ends a drag is not a pick
    this.list.addEventListener('click', (e) => { if (this.dragged) { e.stopPropagation(); e.preventDefault(); this.dragged = false; } }, true);
  }

  private async saveCurrent(): Promise<void> {
    const cur = this.app.brush;
    const name = await askText('Save brush as', uniqueName(isBuiltIn(cur.name) ? `My ${cur.name}` : cur.name, this.names()), 'Save');
    if (name === null) return;
    const own = this.mine.findIndex((b) => b.name === name.trim());
    if (own >= 0) {
      // saving under your own brush's name updates it
      this.mine = this.mine.map((b, i) => (i === own ? { ...cloneBrush(cur), name: b.name } : b));
      this.saveMine();
      this.app.setBrush(this.mine[own]!, false);
      this.render();
      return;
    }
    this.add({ ...cloneBrush(cur), name: uniqueName(name, this.names()) });
  }

  private async rename(b: BrushSettings): Promise<void> {
    const name = await askText('Rename brush', b.name, 'Rename');
    if (name === null || name.trim() === b.name) return;
    const next = uniqueName(name, this.names());
    this.mine = this.mine.map((x) => (x.name === b.name ? { ...x, name: next } : x));
    this.saveMine();
    this.setSets(renamedIn(this.sets, b.name, next));
    this.app.renameBrushPreferences(b.name, next);
    this.render();
  }

  private async remove(b: BrushSettings): Promise<void> {
    if (!(await confirmBox(`Delete “${b.name}”?`, 'It is removed from My brushes on this device. Drawings made with it are not changed.', 'Delete', true))) return;
    this.mine = this.mine.filter((x) => x.name !== b.name);
    this.saveMine();
    this.setSets(forget(this.sets, b.name));
    this.app.forgetBrushPreferences(b.name);
    this.render();
  }

  private place(): void {
    const a = this.currentAnchor();
    if (!a || this.root.hidden) return;
    const r = a.getBoundingClientRect();
    const w = Math.min(520, window.innerWidth - 16);
    this.root.style.width = `${w}px`;
    this.root.style.left = `${Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2))}px`;
    this.root.style.top = `${Math.max(8, Math.min(r.bottom + 6, window.innerHeight - this.root.offsetHeight - 8))}px`;
  }

  private currentAnchor(): HTMLElement | null {
    if (this.anchor?.isConnected) return this.anchor;
    if (!this.anchorParent?.isConnected || !this.anchorLabel) return null;
    return [...this.anchorParent.children].find((e): e is HTMLElement => e instanceof HTMLElement && e.getAttribute('aria-label') === this.anchorLabel) ?? null;
  }

  private render(): void {
    if (this.root.hidden) return;
    this.previewObserver.disconnect();
    const focused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusName = focused?.closest<HTMLElement>('.bl-card')?.dataset.name;
    const focusCat = focused?.closest<HTMLElement>('[data-cat]')?.dataset.cat;
    const listScroll = this.list.scrollTop, catsScroll = this.cats.scrollTop, catsLeft = this.cats.scrollLeft;
    const tool = this.app.smudging ? 'Smudge' : this.app.tool === 'eraser' ? 'Eraser' : this.app.tool === 'pen' ? 'Vector' : 'Brush';
    this.current.textContent = `${this.app.brush.name} · ${tool} · ${this.app.plane === 'line' ? 'Ink' : 'Colour'}`;
    this.current.title = this.current.textContent;
    const favorite = this.app.brushPreferences.favorites.includes(this.app.brush.name);
    this.favorite.setAttribute('aria-pressed', String(favorite));
    this.favorite.title = `${favorite ? 'Remove' : 'Add'} ${this.app.brush.name} ${favorite ? 'from' : 'to'} Favorites`;
    if (!this.categories().some((c) => c.id === this.cat)) this.cat = 'mine';
    const newSet = el('button', { type: 'button', class: 'bl-new', title: 'A new collection for your brushes' }, 'New');
    decorate(newSet, 'plus');
    newSet.addEventListener('click', () => void this.newSet());
    const tabs = el('div', { class: 'bl-tabs', role: 'tablist', 'aria-label': 'Brush collections' });
    tabs.append(
      ...this.categories().map((c) => {
        const count = this.brushesIn(c.id).length;
        const b = el('button', { type: 'button', role: 'tab', 'aria-selected': String(c.id === this.cat), 'data-cat': c.id, 'data-own': c.own ? '1' : '0', title: c.own ? 'Your collection: hold for rename or delete; drop a brush here to move it in' : c.id === 'mine' ? 'Your brushes; drop a brush here to move it back' : c.label }, c.label);
        decorate(b, c.id === FAVORITES ? 'favorite' : c.id === RECENT ? 'recent' : c.own ? 'folder' : c.id === 'sketch' ? 'draw' : c.id === 'ink' ? 'pen' : c.id === 'paint' ? 'brush' : 'brushes');
        b.append(' ', el('span', { class: 'bl-count' }, String(count)));
        b.setAttribute('aria-label', `${c.label} ${count}`);
        b.tabIndex = c.id === this.cat ? 0 : -1;
        b.addEventListener('click', () => {
          this.cat = c.id;
          try {
            localStorage.setItem(CAT_KEY, c.id);
          } catch {
            // not remembered
          }
          this.render();
        });
        return b;
      }),
    );
    this.cats.replaceChildren(tabs, newSet);
    const shown = this.brushesIn(this.cat);
    const cur = this.app.brush.name;
    this.list.replaceChildren(
      ...(shown.length
        ? shown.map((b) => {
            const card = el('button', { type: 'button', class: `bl-card${b.name === cur ? ' on' : ''}`, role: 'option', 'aria-selected': String(b.name === cur), 'data-name': b.name, title: b.name });
            card.append(this.preview(b), el('span', { class: 'bl-name' }, b.name));
            if (this.app.brushPreferences.favorites.includes(b.name)) card.querySelector('.bl-name')!.insertAdjacentHTML('beforeend', iconSvg('favorite'));
            card.addEventListener('click', () => {
              if (this.root.hidden) return;
              const now = performance.now();
              const double = this.lastTap.name === b.name && now - this.lastTap.at < 400;
              this.lastTap = { name: b.name, at: now };
              if (double) this.studio(b);
              else this.use(b);
            });
            return card;
          })
        : [el('p', { class: 'hint bl-empty' }, this.cat === FAVORITES ? 'Choose a brush, then tap Favorite to keep it here. You can also hold a brush for Add to Favorites.' : this.cat === RECENT ? 'Your last five chosen brushes appear here.' : 'No brushes saved yet. Tune a brush, then tap ＋ Save brush.')]),
    );
    // Selecting a brush/category rebuilds its controls: keep keyboard and scrolling in place.
    if (focusName || focusCat) {
      const replacement = [...this.root.querySelectorAll<HTMLElement>('[data-name], [data-cat]')].find(e => focusName ? e.dataset.name === focusName : e.dataset.cat === focusCat);
      replacement?.focus({ preventScroll: true });
      if (!replacement && focusName) this.cats.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
    }
    this.list.scrollTop = listScroll;
    this.cats.scrollTop = catsScroll;
    this.cats.scrollLeft = catsLeft;
  }

  /** A stroke drawn with the brush: thin to thick to thin, in the current colour. */
  private preview(b: BrushSettings): HTMLCanvasElement {
    const c = el('canvas', { class: 'bl-preview', width: String(PW), height: String(PH) });
    if (b.tipImage || b.grainImage || b.dual?.tipImage) {
      this.previewBrushes.set(c, b);
      this.previewObserver.observe(c);
    } else this.drawPreview(c, b);
    return c;
  }

  private drawPreview(c: HTMLCanvasElement, b: BrushSettings): void {
    const g = c.getContext('2d');
    if (!g) return;
    g.clearRect(0, 0, c.width, c.height);
    const pts: StrokePoint[] = [];
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      pts.push({ x: 14 + t * (PW - 28), y: PH / 2 + Math.sin(t * Math.PI * 2) * (PH * 0.26), pressure: 0.15 + 0.85 * Math.sin(t * Math.PI), tiltX: 0, tiltY: 0, t: i * 8 });
    }
    // previews show the brush at a size that fits the card
    const shown = { ...cloneBrush(b), size: Math.min(b.size, 14) };
    const rec: StrokeRecord = { id: 'preview', tool: b.vectorStyle || this.app.tool === 'pen' ? 'pen' : 'brush', brush: shown, color: '#e8e8ee', seed: 7, points: pts };
    const len = strokeLength(pts);
    if (rec.tool === 'pen') drawVectorStroke(g, rec, len);
    else {
      this.engine.begin(rec);
      this.engine.addDabs(dabsForStroke(shown, 7, pts, len));
      g.drawImage(this.engine.displaySource(), 0, 0);
      this.engine.cancel();
    }
  }
}

/** My brushes holds at most this many (kept on the device, in IndexedDB). */
const MINE_MAX = 600;

interface ImportPicture {
  url: string;
  /** Keep the existing grain repeat size even when the stored tile has more samples. */
  grainScaleFactor: number;
}

function oversizePng(bytes: Uint8Array): boolean {
  if (bytes.length < 24) return false;
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return header.getUint32(0) === 0x89504e47 && header.getUint32(12) === 0x49484452 &&
    (header.getUint32(16) > 4096 || header.getUint32(20) > 4096);
}

/** Store a tip or grain as a PNG within the brush library's save limits. */
async function picDataUrl(tip: ImportedTip, limit: number, invert = false, grain?: ImportedBrush['grain']): Promise<ImportPicture | null> {
  let bmp: ImageBitmap | null = null;
  try {
    let src: CanvasImageSource;
    let w: number, h: number;
    if (tip.kind === 'png') {
      if (oversizePng(tip.bytes)) return null;
      bmp = await createImageBitmap(new Blob([tip.bytes as BlobPart], { type: 'image/png' }));
      src = bmp;
      w = bmp.width;
      h = bmp.height;
    } else {
      // white where it paints: the alpha is the tip
      const c = document.createElement('canvas');
      c.width = tip.w;
      c.height = tip.h;
      const g = c.getContext('2d')!;
      const img = g.createImageData(tip.w, tip.h);
      for (let i = 0; i < tip.alpha.length; i++) {
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255;
        img.data[i * 4 + 3] = tip.alpha[i]!;
      }
      g.putImageData(img, 0, 0);
      src = c;
      w = tip.w;
      h = tip.h;
    }
    const side = Math.max(w, h);
    if (side > 4096) return null;
    const out = document.createElement('canvas');
    const og = out.getContext('2d')!;
    for (let cap = grain ? 512 : 256; cap >= 128; cap = Math.floor(cap * 0.8)) {
      const k = Math.min(1, cap / side);
      out.width = Math.max(1, Math.round(w * k));
      out.height = Math.max(1, Math.round(h * k));
      og.imageSmoothingQuality = 'high';
      og.drawImage(src, 0, 0, out.width, out.height);
      if (grain || invert) {
        const image = og.getImageData(0, 0, out.width, out.height);
        const d = image.data;
        const opaqueTip = !grain && d.every((v, i) => i % 4 !== 3 || v >= 250);
        const gain = 2 ** (2 * (grain?.contrast ?? 0));
        const brightness = grain?.brightness ?? 0;
        for (let i = 0; i < d.length; i += 4) {
          const luminance = (d[i]! * 0.3 + d[i + 1]! * 0.59 + d[i + 2]! * 0.11) / 255;
          const alpha = d[i + 3]! / 255;
          const level = grain ? luminance * alpha : opaqueTip ? luminance : alpha;
          const value = invert ? 1 - level : level;
          const adjusted = (value - 0.5) * gain + 0.5 + brightness;
          d[i] = d[i + 1] = d[i + 2] = adjusted * 255;
          d[i + 3] = 255;
        }
        og.putImageData(image, 0, 0);
      }
      const url = out.toDataURL('image/png');
      if (url.length < limit) return { url, grainScaleFactor: Math.min(256, side) / Math.max(out.width, out.height) };
    }
    return null;
  } catch {
    return null;
  } finally {
    bmp?.close();
  }
}

/** The dual brush of a Procreate combined brush: the second brush's tip, size (relative to the main one) and spacing. */
function dualOf(main: ImportedBrush, second: ImportedBrush, tip: string | null): NonNullable<BrushSettings['dual']> {
  return {
    mode: 'add', hardness: tip ? 1 : (second.tipHardness ?? 0.85), size: Math.max(0.05, Math.min(4, (second.size ?? main.size ?? 24) / Math.max(1, main.size ?? 24))),
    spacing: second.spacing ?? 0.15, scatter: second.scatter ?? 0, roundness: second.roundness ?? 1, opacity: second.opacity ?? 1,
    ...(tip ? { tipImage: tip } : {}), ...(second.sizeJitter ? { sizeJitter: second.sizeJitter } : {}), ...(second.follow ? { follow: true } : {}),
  };
}

/** 2Dope brush settings for an imported brush: its tip and grain pictures on a plain base, plus what maps. */
function importedBrush(ib: ImportedBrush, tip: string | null, grain: ImportPicture | null, taken: string[]): BrushSettings {
  const b = cloneBrush(PRESETS[0]!);
  b.name = uniqueName(ib.name, taken);
  if (tip) b.tipImage = tip;
  else delete b.tipImage;
  b.hardness = tip ? 1 : (ib.tipHardness ?? 0.85);
  b.roundness = ib.roundness ?? 1;
  b.angle = 0;
  b.followDirection = ib.follow ?? false;
  // the grain picture is the paper texture; its depth is how strongly it holds paint back
  if (grain) {
    const g = ib.grain;
    b.grainImage = grain.url;
    b.grain = g?.depth ?? 0.8;
    b.grainScale = Math.max(0.1, Math.min(4, g?.scale ? g.scale * 2 : 1)) * grain.grainScaleFactor;
    if (g?.mode) b.grainMode = g.mode;
    if (g?.depthMin) b.grainMin = g.depthMin;
    if (g?.movement !== undefined && g.movement < 1) b.grainMovement = g.movement;
    if (g?.rotation) b.grainRotation = g.rotation;
    // zoom: the grain grows and shrinks with the brush from the imported size
    if (g?.followSize) { b.grainFollow = g.followSize; b.grainRef = ib.size ?? b.size; }
  } else {
    delete b.grainImage;
    b.grain = 0;
  }
  b.spacing = ib.spacing ?? 0.15;
  if (ib.size !== undefined) b.size = ib.size;
  if (ib.opacity !== undefined) b.opacity = ib.opacity;
  b.flow = 1;
  b.scatter = ib.scatter ?? 0;
  // pressure (with its curve and direction), else speed, drives each dynamic
  const dynamic = (d: Dynamic, pressure: number | undefined, invert: boolean | undefined, points: [number, number][] | undefined, speed: number | undefined): Dynamic => {
    if (pressure !== undefined && pressure > 0) return { ...d, control: 'pressure', min: Math.max(0, 1 - pressure), curve: 1, invert: !!invert, ...(points ? { points } : {}) };
    if (speed) return { ...d, control: 'speed', min: Math.max(0, 1 - Math.abs(speed)), curve: 1, invert: speed < 0 };
    return pressure !== undefined ? { ...d, control: 'off' } : d;
  };
  b.sizeDyn = dynamic(b.sizeDyn, ib.pressureSize, ib.pressureSizeInvert, ib.sizeCurve, ib.speedSize);
  if (ib.sizeJitter !== undefined) b.sizeDyn = { ...b.sizeDyn, jitter: ib.sizeJitter };
  b.opacityDyn = dynamic(b.opacityDyn, ib.pressureOpacity, ib.pressureOpacityInvert, ib.opacityCurve, ib.speedOpacity);
  if (ib.opacityJitter !== undefined) b.opacityDyn = { ...b.opacityDyn, jitter: ib.opacityJitter };
  // tapers: a fraction of a long stroke, as document pixels
  if (ib.taperStart !== undefined) b.taperStart = Math.round(ib.taperStart * 160);
  if (ib.taperEnd !== undefined) b.taperEnd = Math.round(ib.taperEnd * 160);
  for (const k of ['taperSize', 'taperOpacity', 'taperShape'] as const) if (ib[k] !== undefined) b[k] = ib[k];
  if (ib.smoothing !== undefined) b.smoothing = ib.smoothing;
  if (ib.stabilize !== undefined) b.stabilize = ib.stabilize;
  for (const k of ['hueJitter', 'satJitter', 'brightJitter', 'wetPull'] as const) if (ib[k] !== undefined) b[k] = ib[k];
  if (ib.strokeColor) b.strokeColor = true;
  if (ib.tilt) b.tiltDyn = { ...ib.tilt };
  return b;
}

