import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EditorModal } from '@/components/EditorModal';
import { useAccess } from '@/context/AccessContext';
import { deleteDecoyNote, listDecoyNotes, saveDecoyNote } from '@/services/database.service';
import { colors, radius } from '@/theme';
import type { DecoyNote } from '@/types/models';
import { formatDate } from '@/utils/format';

export function DecoyNotesScreen() {
  const { lock, tryUnlockVault } = useAccess();
  const [notes, setNotes] = useState<DecoyNote[]>([]);
  const [editing, setEditing] = useState<DecoyNote | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [comment, setComment] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const refresh = useCallback(() => void listDecoyNotes().then(setNotes), []);
  useEffect(refresh, [refresh]);

  const openEditor = (note: DecoyNote | null) => {
    setEditing(note);
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setComment(note?.comment ?? '');
  };

  const save = async () => {
    if (!title.trim()) return;
    await saveDecoyNote({
      id: editing?.id,
      title: title.trim(),
      body,
      comment,
    });
    setEditing(undefined);
    refresh();
  };

  const handleComment = async (value: string) => {
    if (!editing?.isGateway || unlocking) {
      setComment(value);
      return;
    }
    setUnlocking(true);
    try {
      if (await tryUnlockVault(value)) {
        setComment('');
        setEditing(undefined);
      } else {
        setComment(value);
      }
    } finally {
      setUnlocking(false);
    }
  };

  const remove = (note: DecoyNote) => {
    Alert.alert('Удалить заметку?', note.title, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => void deleteDecoyNote(note.id).then(refresh),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <View>
          <Text style={styles.eyebrow}>МОИ ЗАПИСИ</Text>
          <Text style={styles.title}>Заметки</Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={() => openEditor(null)} style={styles.roundButton}>
            <Ionicons name="add" size={25} color={colors.decoy} />
          </Pressable>
          <Pressable onPress={lock} style={styles.roundButton}>
            <Ionicons name="close" size={22} color={colors.muted} />
          </Pressable>
        </View>
      </View>

      <FlatList
        data={notes}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <Pressable onPress={() => openEditor(item)} onLongPress={() => !item.isGateway && remove(item)}>
            <Card style={styles.noteCard}>
              <View style={styles.noteTop}>
                <Text style={styles.noteTitle} numberOfLines={1}>{item.title}</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </View>
              <Text style={styles.preview} numberOfLines={2}>{item.body || 'Пустая заметка'}</Text>
              <Text style={styles.date}>{formatDate(item.updatedAt)}</Text>
            </Card>
          </Pressable>
        )}
      />

      <EditorModal
        visible={editing !== undefined}
        title={editing ? 'Редактирование' : 'Новая заметка'}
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
          placeholder="Текст заметки"
          placeholderTextColor={colors.muted}
          style={styles.bodyInput}
          multiline
          textAlignVertical="top"
        />
        {editing?.isGateway && (
          <View style={styles.commentBlock}>
            <Text style={styles.commentLabel}>Комментарий</Text>
            <TextInput
              value={comment}
              onChangeText={(value) => void handleComment(value)}
              placeholder="Добавить комментарий…"
              placeholderTextColor={colors.muted}
              style={styles.commentInput}
            />
          </View>
        )}
        <View style={styles.modalActions}>
          <Button label="Сохранить" tone="decoy" onPress={() => void save()} />
          {editing && !editing.isGateway && (
            <Button label="Удалить" tone="ghost" onPress={() => remove(editing)} />
          )}
        </View>
      </EditorModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  header: { padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: colors.decoy, fontSize: 11, fontWeight: '800', letterSpacing: 1.4 },
  title: { color: colors.ink, fontSize: 32, fontWeight: '900', letterSpacing: -1 },
  headerActions: { flexDirection: 'row', gap: 8 },
  roundButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: 20, paddingTop: 4, gap: 12, paddingBottom: 40 },
  noteCard: { gap: 10, padding: 17 },
  noteTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  noteTitle: { color: colors.ink, fontSize: 18, fontWeight: '800', flex: 1 },
  preview: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  date: { color: colors.decoy, fontSize: 12, fontWeight: '700' },
  titleInput: { fontSize: 25, fontWeight: '800', color: colors.ink, paddingVertical: 12 },
  bodyInput: {
    minHeight: 220,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  commentBlock: { marginTop: 18, gap: 8 },
  commentLabel: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  commentInput: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 14,
  },
  modalActions: { marginTop: 'auto', gap: 10, paddingTop: 16 },
});
