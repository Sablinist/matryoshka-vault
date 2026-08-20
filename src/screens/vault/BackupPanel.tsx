import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useAccess } from '@/context/AccessContext';
import { exportEncryptedBackup, importEncryptedBackup } from '@/services/backup.service';
import { colors, radius } from '@/theme';

export function BackupPanel() {
  const { beginExternalInteraction, endExternalInteraction } = useAccess();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [progress, setProgress] = useState('');
  const [busy, setBusy] = useState(false);

  const exportData = async () => {
    if (password.length < 8) {
      Alert.alert('Слабый пароль', 'Используйте минимум 8 символов.');
      return;
    }
    if (password !== confirm) {
      Alert.alert('Пароли не совпадают');
      return;
    }
    setBusy(true);
    try {
      const uri = await exportEncryptedBackup(password, setProgress, (active) =>
        active ? beginExternalInteraction() : endExternalInteraction(),
      );
      Alert.alert('Backup создан', `Зашифрованный файл сохранён.\n${uri}`);
    } catch (reason) {
      Alert.alert('Ошибка экспорта', reason instanceof Error ? reason.message : 'Неизвестная ошибка');
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  const importData = () => {
    if (password.length < 8) {
      Alert.alert('Введите пароль backup');
      return;
    }
    Alert.alert(
      'Восстановить backup?',
      'Текущие приватные заметки и медиа будут заменены после полной проверки файла.',
      [
        { text: 'Отмена', style: 'cancel' },
        {
          text: 'Продолжить',
          style: 'destructive',
          onPress: () => {
            setBusy(true);
            void importEncryptedBackup(password, setProgress, (active) =>
              active ? beginExternalInteraction() : endExternalInteraction(),
            )
              .then((result) => Alert.alert('Готово', `Заметок: ${result.notes}\nМедиа: ${result.media}`))
              .catch((reason: unknown) =>
                Alert.alert('Ошибка импорта', reason instanceof Error ? reason.message : 'Неизвестная ошибка'),
              )
              .finally(() => {
                setBusy(false);
                setProgress('');
              });
          },
        },
      ],
    );
  };

  return (
    <View style={styles.root}>
      <Card style={styles.infoCard}>
        <View style={styles.icon}>
          <Ionicons name="shield-checkmark" size={26} color={colors.vault} />
        </View>
        <View style={styles.infoText}>
          <Text style={styles.infoTitle}>AES-256 + контроль целостности</Text>
          <Text style={styles.infoBody}>Архив защищается паролем. Без него восстановить данные невозможно.</Text>
        </View>
      </Card>

      <Text style={styles.label}>Пароль backup</Text>
      <TextInput
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        placeholder="Минимум 8 символов"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />
      <Text style={styles.label}>Повторите пароль для экспорта</Text>
      <TextInput
        value={confirm}
        onChangeText={setConfirm}
        secureTextEntry
        autoCapitalize="none"
        placeholder="Повторите пароль"
        placeholderTextColor={colors.muted}
        style={styles.input}
      />

      {progress ? <Text style={styles.progress}>{progress}</Text> : null}
      <View style={styles.actions}>
        <Button label="Экспорт .dat" tone="vault" loading={busy} onPress={() => void exportData()} />
        <Button label="Импорт .dat" tone="ghost" disabled={busy} onPress={importData} />
      </View>
      <Text style={styles.warning}>Не забывайте пароль: приложение его не сохраняет и не может восстановить.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 16, gap: 10 },
  infoCard: { flexDirection: 'row', gap: 14, marginBottom: 10 },
  icon: { width: 48, height: 48, borderRadius: radius.md, backgroundColor: colors.vaultSoft, alignItems: 'center', justifyContent: 'center' },
  infoText: { flex: 1, gap: 4 },
  infoTitle: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  infoBody: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  label: { color: colors.ink, fontSize: 13, fontWeight: '700', marginTop: 6 },
  input: { height: 52, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radius.md, paddingHorizontal: 14, color: colors.ink, fontSize: 16 },
  progress: { color: colors.vault, textAlign: 'center', fontSize: 13, fontWeight: '700', marginTop: 8 },
  actions: { gap: 10, marginTop: 12 },
  warning: { color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 17, marginTop: 6 },
});
