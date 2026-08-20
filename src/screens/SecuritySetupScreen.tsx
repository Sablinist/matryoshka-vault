import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useAccess } from '@/context/AccessContext';
import { isLegacyVaultMigrationError } from '@/services/security.service';
import { colors, radius } from '@/theme';

const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

export function SecuritySetupScreen() {
  const { completeSetup } = useAccess();
  const [pin, setPin] = useState('');
  const [pinConfirmation, setPinConfirmation] = useState('');
  const [triggerPhrase, setTriggerPhrase] = useState('');
  const [triggerConfirmation, setTriggerConfirmation] = useState('');
  const [vaultPassword, setVaultPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (discardUnreadableLegacyVault = false) => {
    setError(null);
    if (!/^\d{4,8}$/.test(pin)) {
      setError('PIN должен содержать от 4 до 8 цифр');
      return;
    }
    if (pin !== pinConfirmation) {
      setError('PIN-коды не совпадают');
      return;
    }
    if (triggerPhrase !== triggerPhrase.trim() || Array.from(triggerPhrase).length < 8) {
      setError('Кодовая фраза: минимум 8 символов, без пробелов по краям');
      return;
    }
    if (triggerPhrase !== triggerConfirmation) {
      setError('Кодовые фразы не совпадают');
      return;
    }
    if (vaultPassword.length < 10) {
      setError('Пароль хранилища должен быть не короче 10 символов');
      return;
    }
    if (vaultPassword !== passwordConfirmation) {
      setError('Пароли хранилища не совпадают');
      return;
    }

    setLoading(true);
    await nextFrame();
    try {
      await completeSetup(
        { pin, triggerPhrase, vaultPassword },
        { discardUnreadableLegacyVault },
      );
      return;
    } catch (reason) {
      setLoading(false);
      if (
        isLegacyVaultMigrationError(reason) &&
        !discardUnreadableLegacyVault
      ) {
        Alert.alert(
          'Старое хранилище повреждено',
          'Его невозможно расшифровать прежним ключом. Удалить только старую приватную базу и приватные медиа, затем продолжить настройку? Подставные заметки и трекер сохранятся.',
          [
            { text: 'Отмена', style: 'cancel' },
            {
              text: 'Удалить и продолжить',
              style: 'destructive',
              onPress: () => void submit(true),
            },
          ],
        );
        return;
      }
      setError(
        reason instanceof Error
          ? reason.message
          : 'Не удалось сохранить параметры защиты',
      );
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.eyebrow}>ПЕРВИЧНАЯ НАСТРОЙКА</Text>
          <Text style={styles.title}>Создайте свои секреты</Text>
          <Text style={styles.intro}>
            Значения не сохраняются открытым текстом. Запишите их в безопасном месте:
            восстановить забытый пароль хранилища невозможно.
          </Text>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>1. PIN ложного дна</Text>
            <Text style={styles.hint}>От 4 до 8 цифр. Открывает обычные заметки.</Text>
            <SecretInput
              value={pin}
              onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 8))}
              placeholder="PIN"
              keyboardType="number-pad"
            />
            <SecretInput
              value={pinConfirmation}
              onChangeText={(value) => setPinConfirmation(value.replace(/\D/g, '').slice(0, 8))}
              placeholder="Повторите PIN"
              keyboardType="number-pad"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>2. Кодовая фраза</Text>
            <Text style={styles.hint}>
              Минимум 8 символов. Регистр и пробелы внутри фразы имеют значение.
            </Text>
            <SecretInput
              value={triggerPhrase}
              onChangeText={setTriggerPhrase}
              placeholder="Ваша кодовая фраза"
            />
            <SecretInput
              value={triggerConfirmation}
              onChangeText={setTriggerConfirmation}
              placeholder="Повторите кодовую фразу"
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>3. Пароль хранилища</Text>
            <Text style={styles.hint}>
              Не менее 10 символов. Из него выводится ключ шифрования SQLCipher.
            </Text>
            <SecretInput
              value={vaultPassword}
              onChangeText={setVaultPassword}
              placeholder="Пароль хранилища"
            />
            <SecretInput
              value={passwordConfirmation}
              onChangeText={setPasswordConfirmation}
              placeholder="Повторите пароль"
              onSubmitEditing={() => void submit(false)}
            />
          </View>

          {error && <Text style={styles.error}>{error}</Text>}
          <Button
            label="Сохранить и начать"
            tone="vault"
            loading={loading}
            onPress={() => void submit(false)}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

type SecretInputProps = {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'number-pad';
  onSubmitEditing?: () => void;
};

function SecretInput({
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  onSubmitEditing,
}: SecretInputProps) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={onSubmitEditing}
      placeholder={placeholder}
      placeholderTextColor={colors.muted}
      style={styles.input}
      secureTextEntry
      keyboardType={keyboardType}
      autoCapitalize="none"
      autoCorrect={false}
      maxLength={120}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  content: { padding: 24, paddingBottom: 48, gap: 16 },
  eyebrow: { color: colors.vault, fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 30, lineHeight: 35, fontWeight: '900' },
  intro: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  section: {
    padding: 16,
    gap: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  sectionTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    color: colors.ink,
    backgroundColor: colors.paper,
    fontSize: 16,
  },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
});
