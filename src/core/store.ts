import type { AuditEntry, Collection, Row, Snapshot } from './types';

interface Persisted<T> {
  added: T[];
  edited: Record<string, T>;
  removed: string[];
  audit: AuditEntry[];
  counter: number;
}

function readStore<T>(key: string): Persisted<T> {
  const empty: Persisted<T> = { added: [], edited: {}, removed: [], audit: [], counter: 0 };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<Persisted<T>>;
    return {
      added: parsed.added ?? [],
      edited: parsed.edited ?? {},
      removed: parsed.removed ?? [],
      audit: parsed.audit ?? [],
      counter: parsed.counter ?? 0
    };
  } catch {
    return empty;
  }
}

function writeStore<T>(key: string, value: Persisted<T>): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage may be unavailable; data then lives in memory only */
  }
}

export function createCollection<T extends Row>(
  slug: string,
  prefix: string,
  loadSeed: () => Promise<{ seed: T[] }>
): Collection<T> {
  const storageKey = `torqueworks:v1:${slug}`;
  let persisted = readStore<T>(storageKey);
  let base: T[] = [];
  let loaded = false;
  let loading: Promise<void> | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  let snapshot: Snapshot<T> = { rows: [], loaded: false, version: 0 };

  function compute(): T[] {
    const removed = new Set(persisted.removed);
    const out: T[] = [];
    for (const r of base) {
      if (removed.has(r.id)) continue;
      out.push(persisted.edited[r.id] ?? r);
    }
    for (const r of persisted.added) {
      if (removed.has(r.id)) continue;
      out.push(persisted.edited[r.id] ?? r);
    }
    return out;
  }

  function emit(): void {
    version += 1;
    snapshot = { rows: compute(), loaded, version };
    writeStore(storageKey, persisted);
    listeners.forEach((l) => l());
  }

  function log(action: AuditEntry['action'], id: string, summary: string): void {
    persisted.audit = [{ at: new Date().toISOString(), action, id, summary }, ...persisted.audit].slice(0, 300);
  }

  function nextId(): string {
    persisted.counter += 1;
    return `${prefix}-n${String(persisted.counter).padStart(4, '0')}`;
  }

  const collection: Collection<T> = {
    slug,
    ready() {
      if (loaded) return Promise.resolve();
      if (!loading) {
        loading = loadSeed().then((m) => {
          base = m.seed;
          loaded = true;
          version += 1;
          snapshot = { rows: compute(), loaded: true, version };
          listeners.forEach((l) => l());
        });
      }
      return loading;
    },
    getSnapshot() {
      return snapshot;
    },
    subscribe(cb) {
      listeners.add(cb);
      return () => {
        listeners.delete(cb);
      };
    },
    get(id) {
      return snapshot.rows.find((r) => r.id === id);
    },
    create(values) {
      const row = { ...values, id: nextId() } as T;
      persisted.added = [...persisted.added, row];
      log('create', row.id, `Created record ${row.id}`);
      emit();
      return row;
    },
    update(id, values) {
      const current = collection.get(id);
      if (!current) return undefined;
      const next = { ...current, ...values, id } as T;
      const changed = Object.keys(values).filter((k) => (current as Row)[k] !== (values as Row)[k]);
      persisted.edited = { ...persisted.edited, [id]: next };
      log('update', id, changed.length ? `Changed ${changed.join(', ')}` : 'Saved without changes');
      emit();
      return next;
    },
    remove(id) {
      if (!persisted.removed.includes(id)) persisted.removed = [...persisted.removed, id];
      log('delete', id, `Deleted record ${id}`);
      emit();
    },
    bulkRemove(ids) {
      const set = new Set([...persisted.removed, ...ids]);
      persisted.removed = [...set];
      log('bulk', ids[0] ?? '-', `Deleted ${ids.length} records`);
      emit();
    },
    bulkPatch(ids, patch) {
      const edited = { ...persisted.edited };
      for (const id of ids) {
        const current = collection.get(id);
        if (current) edited[id] = { ...current, ...patch, id } as T;
      }
      persisted.edited = edited;
      log('bulk', ids[0] ?? '-', `Updated ${ids.length} records (${Object.keys(patch).join(', ')})`);
      emit();
    },
    importRows(rows) {
      let count = 0;
      const added = [...persisted.added];
      for (const r of rows) {
        added.push({ ...r, id: nextId() } as T);
        count += 1;
      }
      persisted.added = added;
      log('import', '-', `Imported ${count} records`);
      emit();
      return count;
    },
    history() {
      return persisted.audit;
    },
    reset() {
      persisted = { added: [], edited: {}, removed: [], audit: [], counter: 0 };
      emit();
    }
  };
  return collection;
}
