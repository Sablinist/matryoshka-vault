import * as ScreenCapture from 'expo-screen-capture';
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';

import {
  closeVaultDatabase,
  initializeDecoyDatabase,
  initializeVaultDatabase,
} from '@/services/database.service';
import {
  getOrCreateVaultKey,
  verifyDecoyPin,
  verifyVaultTrigger,
} from '@/services/security.service';
import type { AccessLevel } from '@/types/models';

interface AccessContextValue {
  level: AccessLevel;
  ready: boolean;
  error: string | null;
  pinError: string | null;
  openPin: () => void;
  cancelPin: () => void;
  submitPin: (pin: string) => Promise<boolean>;
  tryUnlockVault: (phrase: string) => Promise<boolean>;
  beginExternalInteraction: () => void;
  endExternalInteraction: () => void;
  lock: () => void;
}

const AccessContext = createContext<AccessContextValue | null>(null);
const CAPTURE_KEY = 'matryoshka-secret';

export function AccessProvider({ children }: PropsWithChildren) {
  const [level, setLevel] = useState<AccessLevel>('facade');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const attempts = useRef(0);
  const blockedUntil = useRef(0);
  const externalInteractions = useRef(0);

  useEffect(() => {
    void initializeDecoyDatabase()
      .then(() => setReady(true))
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Не удалось открыть базу');
        setReady(true);
      });
  }, []);

  const lock = useCallback(() => {
    setLevel('facade');
    setPinError(null);
    void closeVaultDatabase().catch(() => undefined);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active' && externalInteractions.current === 0) lock();
    });
    return () => subscription.remove();
  }, [lock]);

  useEffect(() => {
    if (level === 'facade') {
      void ScreenCapture.allowScreenCaptureAsync(CAPTURE_KEY).catch(() => undefined);
    } else {
      void ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY).catch(() => undefined);
    }
  }, [level]);

  const openPin = useCallback(() => {
    setPinError(null);
    void ScreenCapture.preventScreenCaptureAsync(CAPTURE_KEY)
      .catch(() => undefined)
      .finally(() => setLevel('pin'));
  }, []);

  const cancelPin = useCallback(() => {
    setPinError(null);
    setLevel('facade');
  }, []);

  const submitPin = useCallback(async (pin: string) => {
    if (Date.now() < blockedUntil.current) {
      setPinError('Слишком много попыток. Подождите 30 секунд.');
      return false;
    }
    if (await verifyDecoyPin(pin)) {
      attempts.current = 0;
      setPinError(null);
      setLevel('decoy');
      return true;
    }
    attempts.current += 1;
    if (attempts.current >= 5) {
      attempts.current = 0;
      blockedUntil.current = Date.now() + 30_000;
      setPinError('Слишком много попыток. Подождите 30 секунд.');
    } else {
      setPinError('Неверный PIN');
    }
    return false;
  }, []);

  const tryUnlockVault = useCallback(async (phrase: string) => {
    if (!(await verifyVaultTrigger(phrase))) return false;
    const vaultKey = await getOrCreateVaultKey();
    try {
      await initializeVaultDatabase(vaultKey);
    } catch {
      throw new Error(
        'Ключ не соответствует зашифрованной базе. Для ранней тестовой версии удалите приложение и установите сборку 0.1.1 заново.',
      );
    }
    setLevel('vault');
    return true;
  }, []);

  const beginExternalInteraction = useCallback(() => {
    externalInteractions.current += 1;
  }, []);

  const endExternalInteraction = useCallback(() => {
    externalInteractions.current = Math.max(0, externalInteractions.current - 1);
  }, []);

  const value = useMemo<AccessContextValue>(
    () => ({
      level,
      ready,
      error,
      pinError,
      openPin,
      cancelPin,
      submitPin,
      tryUnlockVault,
      beginExternalInteraction,
      endExternalInteraction,
      lock,
    }),
    [
      level,
      ready,
      error,
      pinError,
      openPin,
      cancelPin,
      submitPin,
      tryUnlockVault,
      beginExternalInteraction,
      endExternalInteraction,
      lock,
    ],
  );

  return <AccessContext.Provider value={value}>{children}</AccessContext.Provider>;
}

export function useAccess(): AccessContextValue {
  const context = useContext(AccessContext);
  if (!context) throw new Error('useAccess must be used within AccessProvider');
  return context;
}
