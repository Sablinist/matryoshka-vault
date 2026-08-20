import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EditorModal } from '@/components/EditorModal';
import {
  deletePrivateNote,
  listPrivateNotes,
  savePrivateNote,
} from '@/services/database.service';
import { colors, radius } from '@/theme';
import type { PrivateNote } from '@/types/models';
import { formatDate } from '@/utils/format';

export function PrivateNotesPanel() {
  const [notes, setNotes] = useState<PrivateNote[]>([]);
  const [editing, setEditing] = useState<PrivateNote | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);
  const [query, setQuery] = useState('');

  const refresh = useCallback(() => void listPrivateNotes().then(setNotes), []);
  useEffect(refresh, [refresh]);

  const open = (note: PrivateNote | null) => {
    setEditing(note);
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setPinned(note?.pinned ?? false);
  };

  const save = async () => {
    if (!title.trim()) return;
    await savePrivateNote({ id: editing?.id, title: title.trim(), body, pinned });
    setEditing(undefined);
    refresh();
  };

  const remove = (note: PrivateNote) => {
    Alert.alert('Удалить приватную заметку?', 'Это действие нельзя отменить.', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => void deletePrivateNote(note.id).then(() => {
          setEditing(undefined);
          refresh();
        }),
      },
    ]);
  };

  const filtered = notes.filter((note) =>
    `${note.title}\n${note.body}`.toLocaleLowerCase('ru').includes(query.toLocaleLowerCase('ru')),
  );

  return (
    <View style={styles.root}>
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Поиск"
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
          />
        </View>
        <Pressable onPress={() => open(null)} style={styles.addButton}>
          <Ionicons name="add" size={25} color={colors.white} />
        </Pressable>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="document-lock-outline" size={38} color={colors.vault} />
            <Text style={styles.emptyTitle}>Приватных заметок пока нет</Text>
            <Text style={styles.emptyText}>Создайте первую запись кнопкой «+»</Text>
          </View>
        }
        renderItem={({ item }) => (
          <Pressable onPress={() => open(item)} onLongPress={() => remove(item)}>
            <Card style={styles.noteCard}>
              <View style={styles.noteTitleRow}>
                {item.pinned && <Ionicons name="pin" size={15} color={colors.vault} />}
                <Text style={styles.noteTitle} numberOfLines={1}>{item.title}</Text>
              </View>
              <Text style={styles.noteBody} numberOfLines={3}>{item.body || 'Пустая заметка'}</Text>
              <Text style={styles.date}>{formatDate(item.updatedAt)}</Text>
            </Card>
          </Pressable>
        )}
      />

      <EditorModal
        visible={editing !== undefined}
        title={editing ? 'Приватная заметка' : 'Новая заметка'}
        onClose={() => setEditing(undefined)}
      >
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Заголовок"
          placeholderTextColor={colors.muted}
          style={styles.titleInput}
        />
        <TextInput
          value={body}
          onChangeText={setBody}
          placeholder="Начните писать…"
          placeholderTextColor={colors.muted}
          style={styles.bodyInput}
          multiline
          textAlignVertical="top"
        />
        <Pressable onPress={() => setPinned((value) => !value)} style={styles.pinRow}>
          <Ionicons name={pinned ? 'pin' : 'pin-outline'} size={20} color={colors.vault} />
          <Text style={styles.pinLabel}>{pinned ? 'Заметка закреплена' : 'Закрепить заметку'}</Text>
        </Pressable>
        <View style={styles.modalActions}>
          <Button label="Сохранить" tone="vault" onPress={() => void save()} />
          {editing && <Button label="Удалить" tone="ghost" onPress={() => remove(editing)} />}
        </View>
      </EditorModal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  toolbar: { flexDirection: 'row', padding: 16, gap: 10 },
  searchBox: {
    flex: 1,
    minHeight: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  searchInput: { flex: 1, fontSize: 15, color: colors.ink },
  addButton: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.vault,
  },
  list: { padding: 16, paddingTop: 0, gap: 11, paddingBottom: 30 },
  noteCard: { gap: 9, padding: 16 },
  noteTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  noteTitle: { flex: 1, color: colors.ink, fontSize: 17, fontWeight: '800' },
  noteBody: { color: colors.muted, fontSize: 14, lineHeight: 20 },
  date: { color: colors.vault, fontSize: 11, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 70, gap: 8 },
  emptyTitle: { color: colors.ink, fontSize: 17, fontWeight: '800', marginTop: 6 },
  emptyText: { color: colors.muted, fontSize: 14 },
  titleInput: { fontSize: 25, fontWeight: '800', color: colors.ink, paddingVertical: 12 },
  bodyInput: { flex: 1, minHeight: 240, fontSize: 16, lineHeight: 24, color: colors.ink, paddingVertical: 12 },
  pinRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 },
  pinLabel: { color: colors.vault, fontSize: 14, fontWeight: '700' },
  modalActions: { gap: 10 },
});
