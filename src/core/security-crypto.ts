import CryptoJS from 'crypto-js';

const KEY_WORDS = 256 / 32;

export type SecurityDomain = 'decoy-pin' | 'vault-trigger' | 'vault-password';

export function deriveKeyHex(
  secret: string,
  saltHex: string,
  iterations: number,
  domain: SecurityDomain,
): string {
  const salt = CryptoJS.enc.Hex.parse(saltHex);
  return CryptoJS.PBKDF2(`${domain}\u0000${secret}`, salt, {
    keySize: KEY_WORDS,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  }).toString(CryptoJS.enc.Hex);
}

export function vaultKeyVerifier(keyHex: string): string {
  return CryptoJS.HmacSHA256(
    'matryoshka-vault-key-verifier-v2',
    CryptoJS.enc.Hex.parse(keyHex),
  ).toString(CryptoJS.enc.Hex);
}

export function constantTimeEqual(left: string, right: string): boolean {
  const maxLength = Math.max(left.length, right.length);
  let difference = left.length ^ right.length;
  for (let index = 0; index < maxLength; index += 1) {
    difference |= (left.charCodeAt(index) || 0) ^ (right.charCodeAt(index) || 0);
  }
  return difference === 0;
}

export function failureDelayMs(failures: number): number {
  if (failures < 3) return 0;
  return Math.min(5_000 * 2 ** (failures - 3), 5 * 60_000);
}
