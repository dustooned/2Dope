/**
 * Every change goes through a command. That gives undo/redo now, and autosave, scripting and
 * replay later (the same pattern the Craft apps use).
 */
export interface Command {
  label: string;
  do(): void;
  undo(): void;
  /**
   * Drawings whose pixels this command reads or writes. Their pixels must be live (not parked,
   * see core/residency.ts) before the command runs again.
   */
  drawings?: { id: string }[];
}

export class History {
  private done: Command[] = [];
  private undone: Command[] = [];
  /**
   * The recovery point: steps you undid and then left behind by making a new edit. `base` is the
   * number of done steps they branch from; `redo` is that redo stack, as it was.
   */
  private branch: { base: number; redo: Command[] } | null = null;
  onChange: () => void = () => {};
  /** A recovery point was just made (a new edit after Undo). */
  onBranch: () => void = () => {};

  constructor(private readonly limit = 200) {}

  /** Record a command. Pass `applied = false` to run it now. */
  push(cmd: Command, applied = true): void {
    if (!applied) cmd.do();
    // a new edit after Undo: keep what was undone as the recovery point instead of losing it
    if (this.undone.length) { this.branch = { base: this.done.length, redo: this.undone }; this.onBranch(); }
    this.done.push(cmd);
    if (this.done.length > this.limit) { this.done.shift(); if (this.branch && --this.branch.base < 0) this.branch = null; }
    this.undone = [];
    this.onChange();
  }

  /** The command `undo()` would run next. */
  peekUndo(): Command | null {
    return this.done[this.done.length - 1] ?? null;
  }

  /** The command `redo()` would run next. */
  peekRedo(): Command | null {
    return this.undone[this.undone.length - 1] ?? null;
  }

  undo(): Command | null {
    const cmd = this.done.pop();
    if (!cmd) return null;
    cmd.undo();
    this.undone.push(cmd);
    this.onChange();
    return cmd;
  }

  redo(): Command | null {
    const cmd = this.undone.pop();
    if (!cmd) return null;
    cmd.do();
    this.done.push(cmd);
    this.onChange();
    return cmd;
  }

  /**
   * Make the last `n` recorded commands one undo step (an action built from smaller edits).
   * Undo runs them backwards; redo runs them in order.
   */
  combine(n: number, label: string): void {
    if (n < 2 || n > this.done.length) return;
    if (this.branch && this.done.length - n < this.branch.base) this.branch = null;
    const parts = this.done.splice(this.done.length - n, n);
    const ids = new Map(parts.flatMap((c) => c.drawings ?? []).map((d) => [d.id, d]));
    this.done.push({
      label,
      drawings: [...ids.values()],
      do: () => { for (const c of parts) c.do(); },
      undo: () => { for (const c of [...parts].reverse()) c.undo(); },
    });
    this.onChange();
  }

  /** Forget all undo/redo (used when a different project is loaded). */
  clear(): void {
    this.done = [];
    this.undone = [];
    this.branch = null;
    this.onChange();
  }

  /** Label of the first step the recovery point would bring back, or null when there is none. */
  get recoverable(): string | null {
    return this.branch?.redo[this.branch.redo.length - 1]?.label ?? null;
  }

  /** Commands that restoring the recovery point will undo (their drawings must be live first). */
  get recoveryNeeds(): Command[] {
    return this.branch ? [...this.done.slice(this.branch.base), ...this.undone] : [];
  }

  /**
   * Go back to the recovery point: undo the edits made since, and make the steps you had undone
   * redoable again. The edits you just undid become the new recovery point, so you can switch
   * back. Returns false when there is nothing to recover.
   */
  restoreBranch(): boolean {
    const b = this.branch;
    if (!b || b.base > this.done.length) return false;
    // finish any redo of the newer edits first, so they are all kept on the other side
    while (this.undone.length) { const c = this.undone.pop()!; c.do(); this.done.push(c); }
    const newer: Command[] = [];
    while (this.done.length > b.base) { const c = this.done.pop()!; c.undo(); newer.push(c); }
    this.undone = b.redo;
    this.branch = newer.length ? { base: b.base, redo: newer } : null;
    this.onChange();
    return true;
  }

  get canUndo(): boolean {
    return this.done.length > 0;
  }

  get canRedo(): boolean {
    return this.undone.length > 0;
  }
}
