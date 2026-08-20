import CryptoJS from 'crypto-js';
import { z } from 'zod';

const ITERATIONS = 210_000;

const BackupEnvelopeSchema = z.object({
  format: z.literal('MATRYOSHKA_BACKUP'),
  version: z.literal(1),
  kdf: z.literal('PBKDF2-SHA256'),
  iterations: z.number().int().positive(),
  salt: z.string().min(16),
  iv: z.string().min(16),
  ciphertext: z.string().min(1),
  mac: z.string().length(64),
});

export type BackupEnvelope = z.infer<typeof BackupEnvelopeSchema>;

function deriveKeys(password: string, saltHex: string, iterations: number) {
  const derived = CryptoJS.PBKDF2(password, CryptoJS.enc.Hex.parse(saltHex), {
    keySize: 512 / 32,
    iterations,
    hasher: CryptoJS.algo.SHA256,
  });
  return {
    encryptionKey: CryptoJS.lib.WordArray.create(derived.words.slice(0, 8), 32),
    authenticationKey: CryptoJS.lib.WordArray.create(derived.words.slice(8, 16), 32),
  };
}

function macInput(envelope: Omit<BackupEnvelope, 'mac'>): string {
  return [envelope.version, envelope.iterations, envelope.salt, envelope.iv, envelope.ciphertext].join('.');
}

export function encryptBackup(
  zipBase64: string,
  password: string,
  salt: string,
  iv: string,
): string {
  if (password.length < 8) throw new Error('Пароль должен содержать минимум 8 символов');
  if (!/^[a-f0-9]{32}$/i.test(salt) || !/^[a-f0-9]{32}$/i.test(iv)) {
    throw new Error('Invalid backup salt or IV');
  }
  const { encryptionKey, authenticationKey } = deriveKeys(password, salt, ITERATIONS);
  const encrypted = CryptoJS.AES.encrypt(CryptoJS.enc.Base64.parse(zipBase64), encryptionKey, {
    iv: CryptoJS.enc.Hex.parse(iv),
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7,
  });
  const unsigned: Omit<BackupEnvelope, 'mac'> = {
    format: 'MATRYOSHKA_BACKUP',
    version: 1,
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt,
    iv,
    ciphertext: encrypted.ciphertext.toString(CryptoJS.enc.Base64),
  };
  const mac = CryptoJS.HmacSHA256(macInput(unsigned), authenticationKey).toString(CryptoJS.enc.Hex);
  return JSON.stringify({ ...unsigned, mac });
}

export function decryptBackup(payload: string, password: string): string {
  const envelope = BackupEnvelopeSchema.parse(JSON.parse(payload));
  const { encryptionKey, authenticationKey } = deriveKeys(
    password,
    envelope.salt,
    envelope.iterations,
  );
  const { mac, ...unsigned } = envelope;
  const expectedMac = CryptoJS.HmacSHA256(macInput(unsigned), authenticationKey).toString(
    CryptoJS.enc.Hex,
  );
  let difference = expectedMac.length ^ mac.length;
  for (let index = 0; index < expectedMac.length; index += 1) {
    difference |= expectedMac.charCodeAt(index) ^ (mac.charCodeAt(index) || 0);
  }
  if (difference !== 0) throw new Error('Неверный пароль или файл был повреждён');

  const decrypted = CryptoJS.AES.decrypt(
    { ciphertext: CryptoJS.enc.Base64.parse(envelope.ciphertext) } as CryptoJS.lib.CipherParams,
    encryptionKey,
    {
      iv: CryptoJS.enc.Hex.parse(envelope.iv),
      mode: CryptoJS.mode.CBC,
      padding: CryptoJS.pad.Pkcs7,
    },
  );
  return decrypted.toString(CryptoJS.enc.Base64);
}
