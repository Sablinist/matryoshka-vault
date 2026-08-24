import { pbkdf2 } from 'react-native-quick-crypto';

import type { SecurityDomain } from '@/core/security-crypto';

const KEY_LENGTH_BYTES = 256 / 8;

function hexToBytes(hex: string): Uint8Array {
  if (!/^(?:[a-f0-9]{2})+$/i.test(hex)) throw new Error('Invalid KDF salt');
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Runs PBKDF2 in Quick Crypto's native worker instead of blocking the React
 * Native JavaScript thread. Its output is byte-for-byte compatible with the
 * CryptoJS derivation used by versions 0.2.0 and 0.2.1.
 */
export function deriveKeyHexAsync(
  secret: string,
  saltHex: string,
  iterations: number,
  domain: SecurityDomain,
): Promise<string> {
  return new Promise((resolve, reject) => {
    pbkdf2(
      `${domain}\u0000${secret}`,
      hexToBytes(saltHex),
      iterations,
      KEY_LENGTH_BYTES,
      'sha256',
      (error, derivedKey) => {
        if (error) {
          reject(error);
          return;
        }
        if (!derivedKey) {
          reject(new Error('Native PBKDF2 returned no key'));
          return;
        }
        resolve(derivedKey.toString('hex'));
      },
    );
  });
}
