import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

import {
  constantTimeEqual,
  failureDelayMs,
  vaultKeyVerifier,
} from '@/core/security-crypto';
import {
  closeVaultDatabase,
  deleteVaultDatabase,
  rekeyVaultDatabase,
} from '@/services/database.service';
import { deleteAllVaultMedia } from '@/services/media.service';
import { deriveKeyHexAsync } from '@/services/native-kdf.service';

const SECURITY_CONFIG_KEY = 'matryoshka.security.config.v2';
const RATE_LIMIT_KEY = 'matryoshka.security.rate-limit.v2';
const LEGACY_VAULT_KEY = 'matryoshka.vault.master-key.v1';
const SECURITY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: SECURITY_CONFIG_KEY,
};
const RATE_LIMIT_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: RATE_LIMIT_KEY,
};
const LEGACY_VAULT_KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: LEGACY_VAULT_KEY,
};

const ITERATIONS = {
  pin: 120_000,
  trigger: 120_000,
  vault: 210_000,
} as const;

interface SecretVerifier {
  salt: string;
  verifier: string;
  iterations: number;
}

interface SecurityConfig {
  version: 2;
  pin: SecretVerifier;
  trigger: SecretVerifier & { length: number };
  vault: SecretVerifier;
}

export interface SecuritySetupInput {
  pin: string;
  triggerPhrase: string;
  vaultPassword: string;
}

export interface SecuritySetupOptions {
  discardUnreadableLegacyVault?: boolean;
}

export class LegacyVaultMigrationError extends Error {
  readonly code = 'LEGACY_VAULT_UNREADABLE';

  constructor() {
    super(
      'Старое приватное хранилище не удалось открыть. Вероятно, его ключ был повреждён ранней тестовой версией.',
    );
    this.name = 'LegacyVaultMigrationError';
  }
}

export function isLegacyVaultMigrationError(
  reason: unknown,
): reason is LegacyVaultMigrationError {
  return (
    reason instanceof LegacyVaultMigrationError ||
    (reason instanceof Error &&
      'code' in reason &&
      reason.code === 'LEGACY_VAULT_UNREADABLE')
  );
}

export type RateLimitScope = 'pin' | 'vault';

interface RateLimitEntry {
  failures: number;
  blockedUntil: number;
}

type RateLimitState = Record<RateLimitScope, RateLimitEntry>;

let cachedConfig: SecurityConfig | null | undefined;
let cachedRateLimitState: RateLimitState | undefined;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function isHex(value: unknown, length: number): value is string {
  return typeof value === 'string' && new RegExp(`^[a-f0-9]{${length}}$`, 'i').test(value);
}

function isVerifier(value: unknown): value is SecretVerifier {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<SecretVerifier>;
  return (
    isHex(candidate.salt, 32) &&
    isHex(candidate.verifier, 64) &&
    typeof candidate.iterations === 'number' &&
    candidate.iterations >= 100_000
  );
}

function parseConfig(raw: string): SecurityConfig {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') throw new Error('Некорректная конфигурация защиты');
  const candidate = parsed as Partial<SecurityConfig>;
  if (
    candidate.version !== 2 ||
    !isVerifier(candidate.pin) ||
    !isVerifier(candidate.trigger) ||
    !isVerifier(candidate.vault) ||
    typeof candidate.trigger.length !== 'number' ||
    candidate.trigger.length < 8 ||
    candidate.trigger.length > 120
  ) {
    throw new Error('Некорректная конфигурация защиты');
  }
  return candidate as SecurityConfig;
}

async function loadConfig(): Promise<SecurityConfig | null> {
  if (cachedConfig !== undefined) return cachedConfig;
  const raw = await SecureStore.getItemAsync(SECURITY_CONFIG_KEY, SECURITY_OPTIONS);
  cachedConfig = raw ? parseConfig(raw) : null;
  return cachedConfig;
}

async function randomSalt(): Promise<string> {
  return bytesToHex(await Crypto.getRandomBytesAsync(16));
}

function emptyRateLimitState(): RateLimitState {
  return {
    pin: { failures: 0, blockedUntil: 0 },
    vault: { failures: 0, blockedUntil: 0 },
  };
}

function cloneRateLimitState(state: RateLimitState): RateLimitState {
  return {
    pin: { ...state.pin },
    vault: { ...state.vault },
  };
}

async function loadRateLimitState(): Promise<RateLimitState> {
  if (cachedRateLimitState) return cloneRateLimitState(cachedRateLimitState);
  const raw = await SecureStore.getItemAsync(RATE_LIMIT_KEY, RATE_LIMIT_OPTIONS);
  if (!raw) {
    cachedRateLimitState = emptyRateLimitState();
    return cloneRateLimitState(cachedRateLimitState);
  }
  try {
    const parsed = JSON.parse(raw) as Partial<RateLimitState>;
    const state = emptyRateLimitState();
    for (const scope of ['pin', 'vault'] as const) {
      const entry = parsed[scope];
      if (
        entry &&
        Number.isInteger(entry.failures) &&
        entry.failures >= 0 &&
        Number.isFinite(entry.blockedUntil)
      ) {
        state[scope] = entry;
      }
    }
    cachedRateLimitState = state;
    return cloneRateLimitState(state);
  } catch {
    cachedRateLimitState = emptyRateLimitState();
    return cloneRateLimitState(cachedRateLimitState);
  }
}

async function saveRateLimitState(state: RateLimitState): Promise<void> {
  await SecureStore.setItemAsync(RATE_LIMIT_KEY, JSON.stringify(state), RATE_LIMIT_OPTIONS);
  cachedRateLimitState = cloneRateLimitState(state);
}

export async function hasSecuritySetup(): Promise<boolean> {
  return (await loadConfig()) !== null;
}

export async function getVaultTriggerLength(): Promise<number | null> {
  return (await loadConfig())?.trigger.length ?? null;
}

export async function configureSecurity(
  input: SecuritySetupInput,
  options: SecuritySetupOptions = {},
): Promise<number> {
  const pin = input.pin;
  const triggerPhrase = input.triggerPhrase.normalize('NFC');
  const vaultPassword = input.vaultPassword;
  if (!/^\d{4,8}$/.test(pin)) throw new Error('PIN должен содержать от 4 до 8 цифр');
  if (triggerPhrase !== triggerPhrase.trim() || Array.from(triggerPhrase).length < 8) {
    throw new Error('Кодовая фраза должна быть не короче 8 символов и без пробелов по краям');
  }
  if (vaultPassword.length < 10) throw new Error('Пароль хранилища должен быть не короче 10 символов');

  const [pinSalt, triggerSalt, vaultSalt] = await Promise.all([
    randomSalt(),
    randomSalt(),
    randomSalt(),
  ]);
  const [pinVerifier, triggerVerifier, vaultKey] = await Promise.all([
    deriveKeyHexAsync(pin, pinSalt, ITERATIONS.pin, 'decoy-pin'),
    deriveKeyHexAsync(
      triggerPhrase,
      triggerSalt,
      ITERATIONS.trigger,
      'vault-trigger',
    ),
    deriveKeyHexAsync(
      vaultPassword,
      vaultSalt,
      ITERATIONS.vault,
      'vault-password',
    ),
  ]);
  const config: SecurityConfig = {
    version: 2,
    pin: { salt: pinSalt, verifier: pinVerifier, iterations: ITERATIONS.pin },
    trigger: {
      salt: triggerSalt,
      verifier: triggerVerifier,
      iterations: ITERATIONS.trigger,
      length: Array.from(triggerPhrase).length,
    },
    vault: {
      salt: vaultSalt,
      verifier: vaultKeyVerifier(vaultKey),
      iterations: ITERATIONS.vault,
    },
  };

  let legacyKey = await SecureStore.getItemAsync(
    LEGACY_VAULT_KEY,
    LEGACY_VAULT_KEY_OPTIONS,
  );
  if (legacyKey) {
    try {
      if (!isHex(legacyKey, 64)) throw new LegacyVaultMigrationError();
      await closeVaultDatabase();
      await rekeyVaultDatabase(legacyKey, vaultKey);
    } catch (reason) {
      if (!options.discardUnreadableLegacyVault) {
        throw isLegacyVaultMigrationError(reason)
          ? reason
          : new LegacyVaultMigrationError();
      }
      await deleteVaultDatabase();
      await deleteAllVaultMedia();
      await SecureStore.deleteItemAsync(LEGACY_VAULT_KEY, LEGACY_VAULT_KEY_OPTIONS);
      legacyKey = null;
    }
  }

  try {
    await SecureStore.setItemAsync(
      SECURITY_CONFIG_KEY,
      JSON.stringify(config),
      SECURITY_OPTIONS,
    );
  } catch (reason) {
    if (legacyKey) await rekeyVaultDatabase(vaultKey, legacyKey).catch(() => undefined);
    throw reason;
  }

  cachedConfig = config;
  await saveRateLimitState(emptyRateLimitState()).catch(() => undefined);
  if (legacyKey) {
    await SecureStore.deleteItemAsync(LEGACY_VAULT_KEY, LEGACY_VAULT_KEY_OPTIONS)
      .catch(() => undefined);
  }
  return config.trigger.length;
}

export async function verifyDecoyPin(pin: string): Promise<boolean> {
  const config = await loadConfig();
  if (!config) return false;
  const actual = await deriveKeyHexAsync(
    pin,
    config.pin.salt,
    config.pin.iterations,
    'decoy-pin',
  );
  return constantTimeEqual(actual, config.pin.verifier);
}

export async function verifyVaultTrigger(phrase: string): Promise<boolean> {
  const config = await loadConfig();
  const normalizedPhrase = phrase.normalize('NFC');
  if (!config || Array.from(normalizedPhrase).length !== config.trigger.length) return false;
  const actual = await deriveKeyHexAsync(
    normalizedPhrase,
    config.trigger.salt,
    config.trigger.iterations,
    'vault-trigger',
  );
  return constantTimeEqual(actual, config.trigger.verifier);
}

export async function deriveVerifiedVaultKey(password: string): Promise<string | null> {
  const config = await loadConfig();
  if (!config) return null;
  const key = await deriveKeyHexAsync(
    password,
    config.vault.salt,
    config.vault.iterations,
    'vault-password',
  );
  return constantTimeEqual(vaultKeyVerifier(key), config.vault.verifier) ? key : null;
}

export async function getRateLimitRemainingMs(scope: RateLimitScope): Promise<number> {
  const state = await loadRateLimitState();
  return Math.max(0, state[scope].blockedUntil - Date.now());
}

export async function recordFailedAttempt(scope: RateLimitScope): Promise<number> {
  const state = await loadRateLimitState();
  const failures = state[scope].failures + 1;
  const delay = failureDelayMs(failures);
  state[scope] = {
    failures,
    blockedUntil: delay > 0 ? Date.now() + delay : 0,
  };
  await saveRateLimitState(state);
  return delay;
}

export async function clearFailedAttempts(scope: RateLimitScope): Promise<void> {
  const state = await loadRateLimitState();
  state[scope] = { failures: 0, blockedUntil: 0 };
  await saveRateLimitState(state);
}
