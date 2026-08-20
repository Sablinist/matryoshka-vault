import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { VideoView, useVideoPlayer } from 'expo-video';

import { Button } from '@/components/Button';
import { useAccess } from '@/context/AccessContext';
import { deleteMedia, pickAndStoreMedia } from '@/services/media.service';
import { listVaultMedia } from '@/services/database.service';
import { colors, radius } from '@/theme';
import type { VaultMedia } from '@/types/models';
import { formatBytes } from '@/utils/format';

function VideoPreview({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
  });
  return <VideoView player={player} style={styles.fullMedia} nativeControls contentFit="contain" />;
}

export function GalleryPanel() {
  const { beginExternalInteraction, endExternalInteraction } = useAccess();
  const [items, setItems] = useState<VaultMedia[]>([]);
  const [selected, setSelected] = useState<VaultMedia | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => void listVaultMedia().then(setItems), []);
  useEffect(refresh, [refresh]);

  const add = async () => {
    setBusy(true);
    try {
      await pickAndStoreMedia((active) =>
        active ? beginExternalInteraction() : endExternalInteraction(),
      );
      refresh();
    } catch (reason) {
      Alert.alert('Не удалось импортировать', reason instanceof Error ? reason.message : 'Неизвестная ошибка');
    } finally {
      setBusy(false);
    }
  };

  const remove = (item: VaultMedia) => {
    Alert.alert('Удалить файл?', item.originalName, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => void deleteMedia(item).then(() => {
          setSelected(null);
          refresh();
        }),
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View>
          <Text style={styles.count}>{items.length} файлов</Text>
          <Text style={styles.size}>{formatBytes(items.reduce((sum, item) => sum + item.size, 0))}</Text>
        </View>
        <Button label="Добавить" tone="vault" loading={busy} onPress={() => void add()} style={styles.addButton} />
      </View>
      <FlatList
        data={items}
        numColumns={3}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={items.length > 0 ? styles.row : undefined}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="images-outline" size={42} color={colors.vault} />
            <Text style={styles.emptyTitle}>Галерея пуста</Text>
            <Text style={styles.emptyText}>Выбранные файлы копируются во внутреннее хранилище</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => setSelected(item)} onLongPress={() => remove(item)} style={styles.tile}>
            {item.kind === 'image' ? (
              <Image source={{ uri: item.uri }} style={styles.thumbnail} />
            ) : (
              <View style={styles.videoTile}>
                <Ionicons name="play-circle" size={34} color={colors.white} />
                <Text style={styles.videoLabel}>VIDEO</Text>
              </View>
            )}
          </Pressable>
        )}
      />

      <Modal visible={selected !== null} animationType="fade" onRequestClose={() => setSelected(null)}>
        <View style={styles.viewer}>
          <View style={styles.viewerHeader}>
            <Pressable onPress={() => setSelected(null)} style={styles.viewerButton}>
              <Ionicons name="close" size={26} color={colors.white} />
            </Pressable>
            <Text style={styles.viewerName} numberOfLines={1}>{selected?.originalName}</Text>
            <Pressable onPress={() => selected && remove(selected)} style={styles.viewerButton}>
              <Ionicons name="trash-outline" size={22} color={colors.white} />
            </Pressable>
          </View>
          {selected?.kind === 'image' && <Image source={{ uri: selected.uri }} style={styles.fullMedia} resizeMode="contain" />}
          {selected?.kind === 'video' && <VideoPreview uri={selected.uri} />}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbar: { padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  count: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  size: { color: colors.muted, fontSize: 12, marginTop: 2 },
  addButton: { minHeight: 44 },
  grid: { padding: 12, paddingBottom: 30 },
  row: { gap: 6, marginBottom: 6 },
  tile: { flex: 1 / 3, aspectRatio: 1, maxWidth: '33.333%', borderRadius: radius.sm, overflow: 'hidden' },
  thumbnail: { width: '100%', height: '100%', backgroundColor: colors.vaultSoft },
  videoTile: { flex: 1, backgroundColor: colors.vault, alignItems: 'center', justifyContent: 'center', gap: 3 },
  videoLabel: { color: colors.white, fontSize: 9, fontWeight: '800', letterSpacing: 1 },
  empty: { alignItems: 'center', paddingVertical: 80, paddingHorizontal: 25, gap: 8 },
  emptyTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', marginTop: 6 },
  emptyText: { color: colors.muted, fontSize: 14, textAlign: 'center', lineHeight: 20 },
  viewer: { flex: 1, backgroundColor: colors.black },
  viewerHeader: { minHeight: 90, paddingTop: 30, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  viewerButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  viewerName: { flex: 1, color: colors.white, textAlign: 'center', fontSize: 14 },
  fullMedia: { flex: 1, width: '100%' },
});
