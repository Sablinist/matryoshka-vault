import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';

const VAULT_KEY = 'matryoshka.vault.master-key.v1';
const VAULT_KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainService: VAULT_KEY,
};
const DEMO_PIN_HASH = '0ffe1abd1a08215353c233d6e009613e95eec4253832a761af28ff37ac5a150c';
const DEMO_TRIGGER_HASH = 'e6e5fe815f9e5103a5ccf43eb4649619a6e9d61b4071ec68f309dedbe739f435';

export const VAULT_TRIGGER_LENGTH = 17;

async function sha256(value: string): Promise<string> {
  return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value);
}

export async function verifyDecoyPin(pin: string): Promise<boolean> {
  return (await sha256(pin)) === DEMO_PIN_HASH;
}

export async function verifyVaultTrigger(phrase: string): Promise<boolean> {
  return (await sha256(phrase)) === DEMO_TRIGGER_HASH;
}

export async function getOrCreateVaultKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(VAULT_KEY, VAULT_KEY_OPTIONS);
  if (existing) {
    if (!/^[a-f0-9]{64}$/i.test(existing)) throw new Error('Stored vault key is invalid');
    return existing;
  }

  const bytes = await Crypto.getRandomBytesAsync(32);
  const key = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  await SecureStore.setItemAsync(VAULT_KEY, key, VAULT_KEY_OPTIONS);
  return key;
}
