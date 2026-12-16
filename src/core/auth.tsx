import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

export interface User {
  name: string;
  email: string;
  role: 'Operations Admin' | 'Analyst' | 'Field Engineer';
}

interface AuthApi {
  user: User | null;
  login(email: string, password: string): string | null;
  loginDemo(role?: User['role']): void;
  logout(): void;
}

const KEY = 'torqueworks:user';
const Ctx = createContext<AuthApi | null>(null);

function readUser(): User | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export const DEMO_EMAIL = 'admin@torqueworks.in';
export const DEMO_PASSWORD = 'torqueworks';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readUser);

  const persist = useCallback((u: User | null) => {
    setUser(u);
    try {
      if (u) localStorage.setItem(KEY, JSON.stringify(u));
      else localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
  }, []);

  const api = useMemo<AuthApi>(
    () => ({
      user,
      login(email, password) {
        if (email.trim().toLowerCase() === DEMO_EMAIL && password === DEMO_PASSWORD) {
          persist({ name: 'Aarav Mehta', email: DEMO_EMAIL, role: 'Operations Admin' });
          return null;
        }
        return 'Invalid email or password. Use the demo credentials shown below.';
      },
      loginDemo(role = 'Operations Admin') {
        const names: Record<User['role'], string> = {
          'Operations Admin': 'Aarav Mehta',
          Analyst: 'Diya Nair',
          'Field Engineer': 'Kabir Rao'
        };
        persist({ name: names[role], email: DEMO_EMAIL, role });
      },
      logout() {
        persist(null);
      }
    }),
    [user, persist]
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth must be used inside AuthProvider');
  return v;
}
