import type { Project } from '@/types/project';

type Snapshot = { project: Project; selection: string | null };

// Project edits are immutable. Unchanged scenes and illustrations are shared.
export class EditHistory {
  private past: Snapshot[] = [];
  private future: Snapshot[] = [];
  private group?: string;
  private time = 0;
  private started = 0;

  get canUndo() { return this.past.length > 0; }
  get canRedo() { return this.future.length > 0; }

  record(before: Snapshot, group?: string, now = Date.now()) {
    if (!group || group !== this.group || now - this.time >= 750 || now - this.started >= 5000) {
      this.started = now;
      this.past.push(before);
      if (this.past.length > 80) this.past.shift();
    }
    this.group = group;
    this.time = now;
    this.future = [];
  }

  move(direction: 'undo' | 'redo', current: Snapshot) {
    const [from, to] = direction === 'undo' ? [this.past, this.future] : [this.future, this.past];
    const next = from.pop();
    if (!next) return;
    to.push(current);
    this.group = undefined;
    return next;
  }
}
