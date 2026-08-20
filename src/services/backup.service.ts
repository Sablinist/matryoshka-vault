import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import { z } from 'zod';

import {
  listPrivateNotes,
  listVaultMedia,
  replaceVaultContent,
} from '@/services/database.service';
import { decryptBackup, encryptBackup } from '@/services/backup-crypto.service';
import { ensureMediaDirectory, MEDIA_DIRECTORY } from '@/services/media.service';
import type { PrivateNote, VaultMedia } from '@/types/models';

const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

const ManifestSchema = z.object({
  format: z.literal('MATRYOSHKA_VAULT'),
  schemaVersion: z.literal(1),
  createdAt: z.number(),
  notes: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      body: z.string(),
      pinned: z.boolean(),
      createdAt: z.number(),
      updatedAt: z.number(),
    }),
  ),
  media: z.array(
    z.object({
      id: z.string(),
      storedName: z.string().regex(/^[a-zA-Z0-9._-]+$/),
      originalName: z.string(),
      mimeType: z.string(),
      kind: z.enum(['image', 'video']),
      size: z.number().nonnegative(),
      width: z.number().nullable(),
      height: z.number().nullable(),
      duration: z.number().nullable(),
      createdAt: z.number(),
    }),
  ),
});

type Manifest = z.infer<typeof ManifestSchema>;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function exportEncryptedBackup(
  password: string,
  onProgress?: (message: string) => void,
  onExternalInteraction?: (active: boolean) => void,
): Promise<string> {
  onProgress?.('Собираем данные…');
  const [notes, media] = await Promise.all([listPrivateNotes(), listVaultMedia()]);
  const totalBytes = media.reduce((sum, item) => sum + item.size, 0);
  if (totalBytes > MAX_BACKUP_BYTES) {
    throw new Error('Для безопасной работы JS-экспорта размер хранилища ограничен 50 МБ');
  }

  const zip = new JSZip();
  const manifest: Manifest = {
    format: 'MATRYOSHKA_VAULT',
    schemaVersion: 1,
    createdAt: Date.now(),
    notes,
    media: media.map(({ uri: _uri, ...item }) => item),
  };
  zip.file('manifest.json', JSON.stringify(manifest));

  for (let index = 0; index < media.length; index += 1) {
    const item = media[index];
    if (!item) continue;
    onProgress?.(`Добавляем медиа ${index + 1} из ${media.length}…`);
    const base64 = await FileSystem.readAsStringAsync(item.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    zip.file(`media/${item.storedName}`, base64, { base64: true });
  }

  onProgress?.('Шифруем архив…');
  const zipBase64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
  const [salt, iv] = await Promise.all([
    Crypto.getRandomBytesAsync(16),
    Crypto.getRandomBytesAsync(16),
  ]);
  const payload = encryptBackup(zipBase64, password, bytesToHex(salt), bytesToHex(iv));
  const fileName = `matryoshka-${new Date().toISOString().slice(0, 10)}.dat`;

  if (FileSystem.StorageAccessFramework) {
    onProgress?.('Выберите папку для сохранения…');
    onExternalInteraction?.(true);
    const permission = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(
      FileSystem.StorageAccessFramework.getUriForDirectoryInRoot('Download'),
    ).finally(() => onExternalInteraction?.(false));
    if (permission.granted) {
      const uri = await FileSystem.StorageAccessFramework.createFileAsync(
        permission.directoryUri,
        fileName,
        'application/octet-stream',
      );
      await FileSystem.writeAsStringAsync(uri, payload, { encoding: FileSystem.EncodingType.UTF8 });
      return uri;
    }
  }

  const fallbackUri = `${FileSystem.cacheDirectory}${fileName}`;
  await FileSystem.writeAsStringAsync(fallbackUri, payload, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  if (await Sharing.isAvailableAsync()) {
    onExternalInteraction?.(true);
    await Sharing.shareAsync(fallbackUri).finally(() => onExternalInteraction?.(false));
  }
  return fallbackUri;
}

export async function importEncryptedBackup(
  password: string,
  onProgress?: (message: string) => void,
  onExternalInteraction?: (active: boolean) => void,
): Promise<{ notes: number; media: number }> {
  onExternalInteraction?.(true);
  const result = await DocumentPicker.getDocumentAsync({
    type: '*/*',
    copyToCacheDirectory: true,
    multiple: false,
  }).finally(() => onExternalInteraction?.(false));
  if (result.canceled) throw new Error('Импорт отменён');
  const asset = result.assets[0];
  if (!asset) throw new Error('Файл не выбран');
  if (asset.size != null && asset.size > 150 * 1024 * 1024) {
    throw new Error('Файл слишком большой для безопасного JS-импорта');
  }

  onProgress?.('Проверяем и расшифровываем…');
  const payload = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  const zipBase64 = decryptBackup(payload, password);
  const zip = await JSZip.loadAsync(zipBase64, { base64: true });
  const manifestFile = zip.file('manifest.json');
  if (!manifestFile) throw new Error('В архиве отсутствует manifest.json');
  const manifest = ManifestSchema.parse(JSON.parse(await manifestFile.async('string')));

  const stageDirectory = `${FileSystem.cacheDirectory}vault-import-${Crypto.randomUUID()}/`;
  await FileSystem.makeDirectoryAsync(stageDirectory, { intermediates: true });
  try {
    for (let index = 0; index < manifest.media.length; index += 1) {
      const item = manifest.media[index];
      if (!item) continue;
      const entry = zip.file(`media/${item.storedName}`);
      if (!entry) throw new Error(`Не найден медиафайл ${item.storedName}`);
      onProgress?.(`Проверяем медиа ${index + 1} из ${manifest.media.length}…`);
      const base64 = await entry.async('base64');
      await FileSystem.writeAsStringAsync(`${stageDirectory}${item.storedName}`, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
    }

    await ensureMediaDirectory();
    const rollbackDirectory = `${FileSystem.cacheDirectory}vault-rollback-${Crypto.randomUUID()}/`;
    await FileSystem.makeDirectoryAsync(rollbackDirectory, { intermediates: true });
    const current = await FileSystem.readDirectoryAsync(MEDIA_DIRECTORY);
    for (const name of current) {
      await FileSystem.moveAsync({
        from: `${MEDIA_DIRECTORY}${name}`,
        to: `${rollbackDirectory}${name}`,
      });
    }
    const staged = await FileSystem.readDirectoryAsync(stageDirectory);
    for (const name of staged) {
      await FileSystem.moveAsync({
        from: `${stageDirectory}${name}`,
        to: `${MEDIA_DIRECTORY}${name}`,
      });
    }

    try {
      const media: VaultMedia[] = manifest.media.map((item) => ({
        ...item,
        uri: `${MEDIA_DIRECTORY}${item.storedName}`,
      }));
      await replaceVaultContent(manifest.notes as PrivateNote[], media);
      await FileSystem.deleteAsync(rollbackDirectory, { idempotent: true });
      return { notes: manifest.notes.length, media: media.length };
    } catch (reason) {
      const imported = await FileSystem.readDirectoryAsync(MEDIA_DIRECTORY);
      for (const name of imported) {
        await FileSystem.deleteAsync(`${MEDIA_DIRECTORY}${name}`, { idempotent: true });
      }
      const rollback = await FileSystem.readDirectoryAsync(rollbackDirectory);
      for (const name of rollback) {
        await FileSystem.moveAsync({
          from: `${rollbackDirectory}${name}`,
          to: `${MEDIA_DIRECTORY}${name}`,
        });
      }
      throw reason;
    } finally {
      await FileSystem.deleteAsync(rollbackDirectory, { idempotent: true });
    }
  } finally {
    await FileSystem.deleteAsync(stageDirectory, { idempotent: true });
  }
}
