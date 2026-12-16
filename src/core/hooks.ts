import { useEffect, useState, useSyncExternalStore } from 'react';
import type { Collection, ModuleBundle, Row, Snapshot } from './types';
import { findModule } from '../modules/registry';

export function useRows<T extends Row>(collection: Collection<T>): Snapshot<T> {
  useEffect(() => {
    void collection.ready();
  }, [collection]);
  return useSyncExternalStore(collection.subscribe, collection.getSnapshot, collection.getSnapshot);
}

const cache = new Map<string, Promise<ModuleBundle>>();

export function loadBundle(slug: string): Promise<ModuleBundle> {
  const entry = findModule(slug);
  if (!entry) return Promise.reject(new Error(`Unknown module "${slug}"`));
  let p = cache.get(slug);
  if (!p) {
    p = entry.loader().then((m) => m.default);
    p.catch(() => cache.delete(slug));
    cache.set(slug, p);
  }
  return p;
}

type BundleState = { slug: string; bundle?: ModuleBundle; error?: string };

export function useBundle(slug: string | undefined): { loading: boolean; bundle?: ModuleBundle; error?: string } {
  const [state, setState] = useState<BundleState | null>(null);
  useEffect(() => {
    if (!slug) return;
    let alive = true;
    loadBundle(slug)
      .then((bundle) => alive && setState({ slug, bundle }))
      .catch((e: unknown) => alive && setState({ slug, error: e instanceof Error ? e.message : String(e) }));
    return () => {
      alive = false;
    };
  }, [slug]);
  if (!slug) return { loading: false, error: 'Missing module' };
  if (!state || state.slug !== slug) return { loading: true };
  return { loading: false, bundle: state.bundle, error: state.error };
}

export function useDocTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · TorqueWorks`;
  }, [title]);
}
