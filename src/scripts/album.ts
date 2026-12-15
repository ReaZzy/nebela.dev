// The pager follows the latest request while the last decoded photo stays visible.
export class AlbumCursor {
  current = -1;
  pending?: number;
  readonly ids: string[];

  constructor(ids: string[]) {
    this.ids = ids;
  }

  request(hash: string) {
    let selected = -1;
    try {
      selected = this.ids.indexOf(decodeURIComponent(hash.slice(1)));
    } catch {
      // Treat a malformed escape like any unrelated fragment.
    }
    if (this.current >= 0 && hash && selected < 0) return;
    const index = Math.max(0, selected);
    if (index === this.pending) return;
    this.pending = index === this.current ? undefined : index;
    return index;
  }

  settle(index: number, ready: boolean) {
    if (index !== this.pending) return false;
    this.pending = undefined;
    if (ready) this.current = index;
    return true;
  }

  neighbors(index: number) {
    const total = this.ids.length;
    return [(index - 1 + total) % total, (index + 1) % total];
  }
}
