import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export interface Settings {
  theme: 'light' | 'dark';
  density: 'comfortable' | 'compact';
  pageSize: number;
}

const KEY = 'torqueworks:settings';
const DEFAULTS: Settings = { theme: 'light', density: 'comfortable', pageSize: 15 };

interface Api {
  settings: Settings;
  update(patch: Partial<Settings>): void;
}

const Ctx = createContext<Api | null>(null);

function read(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    /* ignore */
  }
  const prefersDark = typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  return { ...DEFAULTS, theme: prefersDark ? 'dark' : 'light' };
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(read);
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
    document.documentElement.dataset.density = settings.density;
    try {
      localStorage.setItem(KEY, JSON.stringify(settings));
    } catch {
      /* ignore */
    }
  }, [settings]);
  const api = useMemo<Api>(() => ({ settings, update: (patch) => setSettings((s) => ({ ...s, ...patch })) }), [settings]);
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useSettings(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSettings must be used inside SettingsProvider');
  return v;
}
