/** A Storage in memory, for tests; `broken` throws on every write, like a browser with storage off. */
export class MemoryStorage implements Storage {
  private m = new Map<string, string>();
  constructor(private broken = false) {}
  get length() {
    return this.m.size;
  }
  clear() {
    this.m.clear();
  }
  getItem(k: string) {
    return this.m.get(k) ?? null;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
  setItem(k: string, v: string) {
    if (this.broken) throw new DOMException("quota", "QuotaExceededError");
    this.m.set(k, String(v));
  }
}
