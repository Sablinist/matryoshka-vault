import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { EditorModal } from '@/components/EditorModal';
import { useAccess } from '@/context/AccessContext';
import {
  addDecoyComment,
  deleteDecoyComment,
  deleteDecoyNote,
  listDecoyComments,
  listDecoyNotes,
  saveDecoyNote,
} from '@/services/database.service';
import { VAULT_TRIGGER_LENGTH } from '@/services/security.service';
import { colors, radius } from '@/theme';
import type { DecoyComment, DecoyNote } from '@/types/models';
import { formatDate } from '@/utils/format';

export function DecoyNotesScreen() {
  const { lock, tryUnlockVault } = useAccess();
  const [notes, setNotes] = useState<DecoyNote[]>([]);
  const [editing, setEditing] = useState<DecoyNote | null | undefined>(undefined);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [comments, setComments] = useState<DecoyComment[]>([]);
  const [commentDraft, setCommentDraft] = useState('');
  const [unlocking, setUnlocking] = useState(false);

  const refresh = useCallback(() => void listDecoyNotes().then(setNotes), []);
  useEffect(refresh, [refresh]);

  const openEditor = (note: DecoyNote | null) => {
    setEditing(note);
    setTitle(note?.title ?? '');
    setBody(note?.body ?? '');
    setCommentDraft('');
    setComments([]);
    if (note) void listDecoyComments(note.id).then(setComments);
  };

  const save = async () => {
    if (!title.trim()) return;
    await saveDecoyNote({
      id: editing?.id,
      title: title.trim(),
      body,
    });
    setEditing(undefined);
    refresh();
  };

  const handleCommentDraft = async (value: string) => {
    setCommentDraft(value);
    if (
      !editing?.isGateway ||
      unlocking ||
      Array.from(value).length !== VAULT_TRIGGER_LENGTH
    ) return;

    setUnlocking(true);
    try {
      if (await tryUnlockVault(value)) {
        setCommentDraft('');
        setEditing(undefined);
      }
    } catch (reason) {
      setCommentDraft('');
      Alert.alert(
        'Хранилище не открылось',
        reason instanceof Error
          ? `Ключ или база текущей тестовой установки повреждены. ${reason.message}`
          : 'Не удалось открыть приватное хранилище.',
      );
    } finally {
      setUnlocking(false);
    }
  };

  const postComment = async () => {
    if (!editing || !commentDraft.trim() || unlocking) return;
    await addDecoyComment(editing.id, commentDraft);
    setCommentDraft('');
    setComments(await listDecoyComments(editing.id));
    refresh();
  };

  const removeComment = (comment: DecoyComment) => {
    if (!editing) return;
    Alert.alert('Удалить комментарий?', comment.body, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => void deleteDecoyComment(comment.id).then(async () => {
          setComments(await listDecoyComments(editing.id));
          refresh();
        }),
      },
    ]);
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
              <View style={styles.noteFooter}>
                <Text style={styles.date}>{formatDate(item.updatedAt)}</Text>
                <View style={styles.commentCount}>
                  <Ionicons name="chatbubble-outline" size={13} color={colors.decoy} />
                  <Text style={styles.commentCountText}>{item.commentCount}</Text>
                </View>
              </View>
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
        {editing ? (
          <View style={styles.commentBlock}>
            <View style={styles.commentHeader}>
              <Text style={styles.commentLabel}>Комментарии</Text>
              <Text style={styles.commentTotal}>{comments.length}</Text>
            </View>
            <View style={styles.commentComposer}>
              <TextInput
                value={commentDraft}
                onChangeText={(value) => void handleCommentDraft(value)}
                placeholder="Написать комментарий…"
                placeholderTextColor={colors.muted}
                style={styles.commentInput}
                multiline
                editable={!unlocking}
              />
              <Pressable
                accessibilityLabel="Добавить комментарий"
                disabled={!commentDraft.trim() || unlocking}
                onPress={() => void postComment()}
                style={({ pressed }) => [
                  styles.sendButton,
                  (!commentDraft.trim() || unlocking || pressed) && styles.sendButtonDisabled,
                ]}
              >
                {unlocking ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Ionicons name="arrow-up" size={20} color={colors.white} />
                )}
              </Pressable>
            </View>
            <ScrollView style={styles.commentsList} nestedScrollEnabled>
              {comments.length === 0 ? (
                <Text style={styles.noComments}>Комментариев пока нет</Text>
              ) : (
                comments.map((item) => (
                  <View key={item.id} style={styles.commentCard}>
                    <View style={styles.commentBodyRow}>
                      <Text style={styles.commentBody}>{item.body}</Text>
                      <Pressable
                        accessibilityLabel="Удалить комментарий"
                        hitSlop={10}
                        onPress={() => removeComment(item)}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.muted} />
                      </Pressable>
                    </View>
                    <Text style={styles.commentDate}>{formatDate(item.createdAt)}</Text>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        ) : (
          <Text style={styles.newNoteHint}>Сохраните заметку, чтобы добавлять комментарии</Text>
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
  noteFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  date: { color: colors.decoy, fontSize: 12, fontWeight: '700' },
  commentCount: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  commentCountText: { color: colors.decoy, fontSize: 12, fontWeight: '700' },
  titleInput: { fontSize: 25, fontWeight: '800', color: colors.ink, paddingVertical: 12 },
  bodyInput: {
    minHeight: 145,
    maxHeight: 210,
    color: colors.ink,
    fontSize: 16,
    lineHeight: 24,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  commentBlock: { marginTop: 18, gap: 8 },
  commentHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  commentLabel: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  commentTotal: {
    minWidth: 22,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.pill,
    color: colors.decoy,
    backgroundColor: colors.decoySoft,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '800',
  },
  commentComposer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  commentInput: {
    flex: 1,
    minHeight: 48,
    maxHeight: 96,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: colors.decoy,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: { opacity: 0.45 },
  commentsList: { maxHeight: 175 },
  noComments: { color: colors.muted, fontSize: 13, paddingVertical: 8 },
  commentCard: {
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    gap: 5,
  },
  commentBodyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  commentBody: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 20 },
  commentDate: { color: colors.muted, fontSize: 10 },
  newNoteHint: { color: colors.muted, fontSize: 12, marginTop: 14 },
  modalActions: { marginTop: 'auto', gap: 10, paddingTop: 16 },
});
