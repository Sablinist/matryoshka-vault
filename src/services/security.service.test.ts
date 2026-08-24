import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  closeVaultDatabase: vi.fn(),
  deleteAllVaultMedia: vi.fn(),
  deleteItemAsync: vi.fn(),
  deleteVaultDatabase: vi.fn(),
  getItemAsync: vi.fn(),
  rekeyVaultDatabase: vi.fn(),
  setItemAsync: vi.fn(),
}));

vi.mock('expo-crypto', () => ({
  getRandomBytesAsync: vi.fn(async () => new Uint8Array(16).fill(7)),
}));

vi.mock('expo-secure-store', () => ({
  deleteItemAsync: mocks.deleteItemAsync,
  getItemAsync: mocks.getItemAsync,
  setItemAsync: mocks.setItemAsync,
}));

vi.mock('@/core/security-crypto', () => ({
  constantTimeEqual: vi.fn((left: string, right: string) => left === right),
  failureDelayMs: vi.fn(() => 0),
  vaultKeyVerifier: vi.fn(() => 'cd'.repeat(32)),
}));

vi.mock('@/services/native-kdf.service', () => ({
  deriveKeyHexAsync: vi.fn(async () => 'ab'.repeat(32)),
}));

vi.mock('@/services/database.service', () => ({
  closeVaultDatabase: mocks.closeVaultDatabase,
  deleteVaultDatabase: mocks.deleteVaultDatabase,
  rekeyVaultDatabase: mocks.rekeyVaultDatabase,
}));

vi.mock('@/services/media.service', () => ({
  deleteAllVaultMedia: mocks.deleteAllVaultMedia,
}));

import {
  configureSecurity,
  LegacyVaultMigrationError,
} from './security.service';

const setup = {
  pin: '2468',
  triggerPhrase: 'private phrase',
  vaultPassword: 'long-password',
};

describe('legacy vault recovery', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getItemAsync.mockResolvedValue('12'.repeat(32));
    mocks.rekeyVaultDatabase.mockRejectedValue(new Error('file is not a database'));
  });

  it('never deletes an unreadable legacy vault without confirmation', async () => {
    await expect(configureSecurity(setup)).rejects.toBeInstanceOf(
      LegacyVaultMigrationError,
    );
    expect(mocks.deleteVaultDatabase).not.toHaveBeenCalled();
    expect(mocks.deleteAllVaultMedia).not.toHaveBeenCalled();
  });

  it('deletes only private legacy storage after explicit confirmation', async () => {
    const triggerLength = await configureSecurity(setup, {
      discardUnreadableLegacyVault: true,
    });

    expect(triggerLength).toBe(Array.from(setup.triggerPhrase).length);
    expect(mocks.deleteVaultDatabase).toHaveBeenCalledOnce();
    expect(mocks.deleteAllVaultMedia).toHaveBeenCalledOnce();
    expect(mocks.deleteItemAsync).toHaveBeenCalled();
    expect(mocks.setItemAsync).toHaveBeenCalled();
  });
});
