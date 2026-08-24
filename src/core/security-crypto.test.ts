import { describe, expect, it } from 'vitest';

import {
  constantTimeEqual,
  deriveKeyHex,
  failureDelayMs,
  vaultKeyVerifier,
} from './security-crypto';

describe('security crypto', () => {
  it('derives stable domain-separated keys', () => {
    const salt = '00112233445566778899aabbccddeeff';
    const first = deriveKeyHex('same secret', salt, 10, 'decoy-pin');
    expect(first).toHaveLength(64);
    expect(deriveKeyHex('same secret', salt, 10, 'decoy-pin')).toBe(first);
    expect(deriveKeyHex('same secret', salt, 10, 'vault-trigger')).not.toBe(first);
  });

  it('verifies fixed-size values without direct string equality', () => {
    expect(constantTimeEqual('abcd', 'abcd')).toBe(true);
    expect(constantTimeEqual('abcd', 'abce')).toBe(false);
    expect(constantTimeEqual('abcd', 'abc')).toBe(false);
  });

  it('creates a separate verifier for the SQLCipher key', () => {
    const key = 'ab'.repeat(32);
    expect(vaultKeyVerifier(key)).toHaveLength(64);
    expect(vaultKeyVerifier(key)).not.toBe(key);
  });

  it('uses an exponential delay capped at five minutes', () => {
    expect(failureDelayMs(2)).toBe(0);
    expect(failureDelayMs(3)).toBe(5_000);
    expect(failureDelayMs(4)).toBe(10_000);
    expect(failureDelayMs(20)).toBe(300_000);
  });
});
