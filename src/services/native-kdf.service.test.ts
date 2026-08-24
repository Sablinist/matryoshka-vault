import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  pbkdf2: vi.fn(),
}));

vi.mock('react-native-quick-crypto', () => ({
  pbkdf2: mocks.pbkdf2,
}));

import { deriveKeyHexAsync } from './native-kdf.service';

describe('native KDF adapter', () => {
  beforeEach(() => vi.clearAllMocks());

  it('preserves the legacy domain-separated PBKDF2 input format', async () => {
    mocks.pbkdf2.mockImplementation((
      password: string,
      salt: Uint8Array,
      iterations: number,
      keyLength: number,
      digest: string,
      callback: (error: Error | null, key?: { toString: (encoding: string) => string }) => void,
    ) => {
      expect(password).toBe('vault-password\u0000Глеб выбрал Алису');
      expect(Array.from(salt)).toEqual([
        0x00, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77,
        0x88, 0x99, 0xaa, 0xbb, 0xcc, 0xdd, 0xee, 0xff,
      ]);
      expect(iterations).toBe(210_000);
      expect(keyLength).toBe(32);
      expect(digest).toBe('sha256');
      callback(null, { toString: (encoding) => encoding === 'hex' ? 'ab'.repeat(32) : '' });
    });

    await expect(deriveKeyHexAsync(
      'Глеб выбрал Алису',
      '00112233445566778899aabbccddeeff',
      210_000,
      'vault-password',
    )).resolves.toBe('ab'.repeat(32));
  });

  it('rejects native failures instead of accepting an empty key', async () => {
    const failure = new Error('native failure');
    mocks.pbkdf2.mockImplementation((
      _password: string,
      _salt: Uint8Array,
      _iterations: number,
      _keyLength: number,
      _digest: string,
      callback: (error: Error | null) => void,
    ) => callback(failure));

    await expect(deriveKeyHexAsync(
      'password',
      '00112233445566778899aabbccddeeff',
      10,
      'decoy-pin',
    )).rejects.toBe(failure);
  });
});
