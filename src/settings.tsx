// Lokale gebruikersinstellingen (bewaard in SecureStore).
import * as SecureStore from 'expo-secure-store';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { setFiatCurrency } from './format';

export type Settings = {
  currency: 'EUR' | 'USD';
  biometrics: boolean;
  hideSpam: boolean;
  hideBalance: boolean;
  /** `<privy user id>:<TERMS_VERSION>` van de laatste akkoord-gever op dit toestel. */
  acceptedTerms: string | null;
};

const DEFAULTS: Settings = { currency: 'EUR', biometrics: false, hideSpam: true, hideBalance: false, acceptedTerms: null };
const KEY = 'orbit.settings.v1';

type Ctx = { settings: Settings; update: (patch: Partial<Settings>) => void; loaded: boolean };
const SettingsContext = createContext<Ctx | null>(null);

async function load(): Promise<Settings> {
  try {
    const raw = Platform.OS === 'web' ? globalThis.localStorage?.getItem(KEY) : await SecureStore.getItemAsync(KEY);
    return raw ? { ...DEFAULTS, ...JSON.parse(raw) } : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

async function save(s: Settings) {
  try {
    const raw = JSON.stringify(s);
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(KEY, raw);
    else await SecureStore.setItemAsync(KEY, raw);
  } catch {
    // niet kritisch
  }
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    load().then((s) => {
      setFiatCurrency(s.currency);
      setSettings(s);
      setLoaded(true);
    });
  }, []);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.currency) setFiatCurrency(patch.currency);
      void save(next);
      return next;
    });
  }, []);

  return <SettingsContext.Provider value={{ settings, update, loaded }}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings moet binnen <SettingsProvider> gebruikt worden');
  return ctx;
}
