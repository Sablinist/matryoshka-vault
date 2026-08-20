import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';

import {
  deleteVaultMediaRecord,
  listVaultMedia,
  saveVaultMedia,
} from '@/services/database.service';
import type { VaultMedia } from '@/types/models';

export const VAULT_ROOT = `${FileSystem.documentDirectory}vault/`;
export const MEDIA_DIRECTORY = `${VAULT_ROOT}media/`;

export async function ensureMediaDirectory(): Promise<void> {
  await FileSystem.makeDirectoryAsync(MEDIA_DIRECTORY, { intermediates: true });
}

export async function deleteAllVaultMedia(): Promise<void> {
  await FileSystem.deleteAsync(VAULT_ROOT, { idempotent: true });
}

function safeExtension(fileName: string | null | undefined, mimeType: string | null | undefined): string {
  const fromName = fileName?.match(/\.([a-z0-9]{1,8})$/i)?.[1]?.toLowerCase();
  if (fromName) return fromName;
  if (mimeType === 'image/png') return 'png';
  if (mimeType === 'image/webp') return 'webp';
  if (mimeType?.startsWith('video/')) return 'mp4';
  return 'jpg';
}

export async function pickAndStoreMedia(
  onExternalInteraction?: (active: boolean) => void,
): Promise<number> {
  await ensureMediaDirectory();
  onExternalInteraction?.(true);
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images', 'videos'],
    allowsMultipleSelection: true,
    selectionLimit: 20,
    quality: 1,
  }).finally(() => onExternalInteraction?.(false));
  if (result.canceled) return 0;

  let imported = 0;
  for (const asset of result.assets) {
    const id = Crypto.randomUUID();
    const extension = safeExtension(asset.fileName, asset.mimeType);
    const storedName = `${id}.${extension}`;
    const destination = `${MEDIA_DIRECTORY}${storedName}`;
    await FileSystem.copyAsync({ from: asset.uri, to: destination });

    const info = await FileSystem.getInfoAsync(destination);
    const item: VaultMedia = {
      id,
      storedName,
      originalName: asset.fileName ?? `media-${id}.${extension}`,
      uri: destination,
      mimeType: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
      kind: asset.type === 'video' ? 'video' : 'image',
      size: info.exists && 'size' in info ? info.size ?? asset.fileSize ?? 0 : asset.fileSize ?? 0,
      width: asset.width || null,
      height: asset.height || null,
      duration: asset.duration ?? null,
      createdAt: Date.now(),
    };
    await saveVaultMedia(item);
    imported += 1;
  }
  return imported;
}

export async function deleteMedia(item: VaultMedia): Promise<void> {
  await FileSystem.deleteAsync(item.uri, { idempotent: true });
  await deleteVaultMediaRecord(item.id);
}

export async function getMediaStats(): Promise<{ count: number; bytes: number }> {
  const items = await listVaultMedia();
  return {
    count: items.length,
    bytes: items.reduce((sum, item) => sum + item.size, 0),
  };
}
