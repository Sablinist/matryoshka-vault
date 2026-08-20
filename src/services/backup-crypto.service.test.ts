import { describe, expect, it } from 'vitest';

import { decryptBackup, encryptBackup } from './backup-crypto.service';

const SALT = '00112233445566778899aabbccddeeff';
const IV = 'ffeeddccbbaa99887766554433221100';

describe('encrypted backup envelope', () => {
  it('round-trips a base64 ZIP payload', () => {
    const source = Buffer.from('matryoshka test archive').toString('base64');
    const encrypted = encryptBackup(source, 'correct horse battery', SALT, IV);
    expect(decryptBackup(encrypted, 'correct horse battery')).toBe(source);
  });

  it('rejects a wrong password', () => {
    const encrypted = encryptBackup('c2VjcmV0', 'correct horse battery', SALT, IV);
    expect(() => decryptBackup(encrypted, 'wrong-password')).toThrow(/пароль|повреждён/i);
  });

  it('rejects modified ciphertext', () => {
    const encrypted = JSON.parse(
      encryptBackup('c2VjcmV0', 'correct horse battery', SALT, IV),
    ) as { ciphertext: string };
    encrypted.ciphertext = `${encrypted.ciphertext.slice(0, -2)}AA`;
    expect(() => decryptBackup(JSON.stringify(encrypted), 'correct horse battery')).toThrow(
      /пароль|повреждён/i,
    );
  });
});
