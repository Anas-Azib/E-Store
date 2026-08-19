import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { ThemePreference } from '@estore/types';
import { accountService } from '../services';
import { useAuth } from './AuthProvider';

const STORAGE_KEY = 'techplus.theme';

interface ThemeContextValue {
  /** What the user chose. */
  preference: ThemePreference;
  /** What is actually painted right now. */
  resolved: 'light' | 'dark';
  setPreference: (value: ThemePreference) => void;
  /** Persists to Supabase as well as locally. Requires a session. */
  savePreference: (value: ThemePreference, notifications: boolean) => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readStored(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  const stored = window.localStorage.getItem(STORAGE_KEY);
  return stored === 'light' || stored === 'dark' || stored === 'system' ? stored : 'system';
}

function systemTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { settings, setSettings, user } = useAuth();
  const [preference, setPreferenceState] = useState<ThemePreference>(readStored);
  const [systemValue, setSystemValue] = useState<'light' | 'dark'>(systemTheme);

  // Follow the OS while the preference is "system".
  useEffect(() => {
    const query = window.matchMedia('(prefers-color-scheme: light)');
    const onChange = (event: MediaQueryListEvent) => setSystemValue(event.matches ? 'light' : 'dark');
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // The signed-in user's stored preference wins over whatever this device had.
  useEffect(() => {
    if (settings?.theme && settings.theme !== preference) {
      setPreferenceState(settings.theme);
      window.localStorage.setItem(STORAGE_KEY, settings.theme);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.theme]);

  const resolved = preference === 'system' ? systemValue : preference;

  useEffect(() => {
    document.documentElement.dataset.theme = resolved;
    document.documentElement.style.colorScheme = resolved;
  }, [resolved]);

  const setPreference = useCallback((value: ThemePreference) => {
    setPreferenceState(value);
    window.localStorage.setItem(STORAGE_KEY, value);
  }, []);

  const savePreference = useCallback(
    async (value: ThemePreference, notifications: boolean) => {
      setPreference(value);
      if (!user) return;
      const saved = await accountService.updateSettings({ theme: value, notifications });
      setSettings(saved);
    },
    [setPreference, user, setSettings],
  );

  const value = useMemo<ThemeContextValue>(
    () => ({ preference, resolved, setPreference, savePreference }),
    [preference, resolved, setPreference, savePreference],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used inside a <ThemeProvider>');
  return context;
}
