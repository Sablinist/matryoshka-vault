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
  clearFailedAttempts,
  configureSecurity,
  deriveVerifiedVaultKey,
  getRateLimitRemainingMs,
  getVaultTriggerLength,
  hasSecuritySetup,
  recordFailedAttempt,
  type SecuritySetupInput,
  type SecuritySetupOptions,
  verifyDecoyPin,
  verifyVaultTrigger,
} from '@/services/security.service';
import type { AccessLevel } from '@/types/models';

interface AccessContextValue {
  level: AccessLevel;
  ready: boolean;
  error: string | null;
  pinError: string | null;
  vaultPasswordError: string | null;
  triggerLength: number | null;
  completeSetup: (
    input: SecuritySetupInput,
    options?: SecuritySetupOptions,
  ) => Promise<void>;
  openPin: () => void;
  cancelPin: () => void;
  submitPin: (pin: string) => Promise<boolean>;
  tryUnlockVault: (phrase: string) => Promise<boolean>;
  submitVaultPassword: (password: string) => Promise<boolean>;
  cancelVaultPassword: () => void;
  beginExternalInteraction: () => void;
  endExternalInteraction: () => void;
  lock: () => void;
}

const AccessContext = createContext<AccessContextValue | null>(null);
const CAPTURE_KEY = 'matryoshka-secret';

function secondsMessage(milliseconds: number): string {
  return `Слишком много попыток. Подождите ${Math.max(1, Math.ceil(milliseconds / 1000))} сек.`;
}

export function AccessProvider({ children }: PropsWithChildren) {
  const [level, setLevel] = useState<AccessLevel>('setup');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pinError, setPinError] = useState<string | null>(null);
  const [vaultPasswordError, setVaultPasswordError] = useState<string | null>(null);
  const [triggerLength, setTriggerLength] = useState<number | null>(null);
  const externalInteractions = useRef(0);
  const configuredRef = useRef(false);

  useEffect(() => {
    void Promise.all([
      initializeDecoyDatabase(),
      hasSecuritySetup(),
      getVaultTriggerLength(),
    ])
      .then(([, isConfigured, storedTriggerLength]) => {
        configuredRef.current = isConfigured;
        setTriggerLength(storedTriggerLength);
        setLevel(isConfigured ? 'facade' : 'setup');
        setReady(true);
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : 'Не удалось открыть базу');
        setReady(true);
      });
  }, []);

  const lock = useCallback(() => {
    setLevel(configuredRef.current ? 'facade' : 'setup');
    setPinError(null);
    setVaultPasswordError(null);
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

  const completeSetup = useCallback(async (
    input: SecuritySetupInput,
    options?: SecuritySetupOptions,
  ) => {
    const configuredTriggerLength = await configureSecurity(input, options);
    configuredRef.current = true;
    setTriggerLength(configuredTriggerLength);
    setPinError(null);
    setVaultPasswordError(null);
    setLevel('facade');
  }, []);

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
    const remaining = await getRateLimitRemainingMs('pin');
    if (remaining > 0) {
      setPinError(secondsMessage(remaining));
      return false;
    }
    if (await verifyDecoyPin(pin)) {
      setPinError(null);
      setLevel('decoy');
      void clearFailedAttempts('pin').catch(() => undefined);
      return true;
    }
    const delay = await recordFailedAttempt('pin');
    setPinError(delay > 0 ? secondsMessage(delay) : 'Неверный PIN');
    return false;
  }, []);

  const tryUnlockVault = useCallback(async (phrase: string) => {
    if (!(await verifyVaultTrigger(phrase))) return false;
    setVaultPasswordError(null);
    setLevel('vault-password');
    return true;
  }, []);

  const submitVaultPassword = useCallback(async (password: string) => {
    const remaining = await getRateLimitRemainingMs('vault');
    if (remaining > 0) {
      setVaultPasswordError(secondsMessage(remaining));
      return false;
    }
    const vaultKey = await deriveVerifiedVaultKey(password);
    if (!vaultKey) {
      const delay = await recordFailedAttempt('vault');
      setVaultPasswordError(delay > 0 ? secondsMessage(delay) : 'Неверный пароль');
      return false;
    }
    try {
      await initializeVaultDatabase(vaultKey);
    } catch {
      setVaultPasswordError('Зашифрованная база повреждена или создана с другим ключом');
      return false;
    }
    setVaultPasswordError(null);
    setLevel('vault');
    void clearFailedAttempts('vault').catch(() => undefined);
    return true;
  }, []);

  const cancelVaultPassword = useCallback(() => {
    setVaultPasswordError(null);
    setLevel('decoy');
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
      vaultPasswordError,
      triggerLength,
      completeSetup,
      openPin,
      cancelPin,
      submitPin,
      tryUnlockVault,
      submitVaultPassword,
      cancelVaultPassword,
      beginExternalInteraction,
      endExternalInteraction,
      lock,
    }),
    [
      level,
      ready,
      error,
      pinError,
      vaultPasswordError,
      triggerLength,
      completeSetup,
      openPin,
      cancelPin,
      submitPin,
      tryUnlockVault,
      submitVaultPassword,
      cancelVaultPassword,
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
