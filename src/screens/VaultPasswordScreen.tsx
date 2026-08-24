import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { useAccess } from '@/context/AccessContext';
import { colors, radius } from '@/theme';

const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

export function VaultPasswordScreen() {
  const {
    cancelVaultPassword,
    submitVaultPassword,
    vaultPasswordError,
  } = useAccess();
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!password) return;
    const candidate = password;
    setPassword('');
    setLoading(true);
    await nextFrame();
    const success = await submitVaultPassword(candidate);
    if (success) return;
    setLoading(false);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.lock}>◆</View>
        <Text style={styles.title}>Пароль хранилища</Text>
        <Text style={styles.subtitle}>
          Пароль используется для вывода ключа шифрования и нигде не сохраняется.
        </Text>
        <TextInput
          autoFocus
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={() => void submit()}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Введите пароль"
          placeholderTextColor={colors.muted}
          style={styles.input}
        />
        {vaultPasswordError && <Text style={styles.error}>{vaultPasswordError}</Text>}
        <View style={styles.actions}>
          <Button
            label="Открыть"
            tone="vault"
            loading={loading}
            disabled={!password}
            onPress={() => void submit()}
          />
          <Button label="Назад к заметкам" tone="ghost" onPress={cancelVaultPassword} />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  root: { flex: 1, justifyContent: 'center', padding: 28, gap: 14 },
  lock: {
    alignSelf: 'center',
    width: 64,
    height: 64,
    borderRadius: radius.pill,
    textAlign: 'center',
    textAlignVertical: 'center',
    fontSize: 23,
    color: colors.vault,
    backgroundColor: colors.vaultSoft,
    lineHeight: 62,
  },
  title: { textAlign: 'center', fontSize: 28, fontWeight: '900', color: colors.ink, marginTop: 10 },
  subtitle: { textAlign: 'center', color: colors.muted, fontSize: 14, lineHeight: 21 },
  input: {
    height: 58,
    marginTop: 18,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    fontSize: 17,
    color: colors.ink,
    paddingHorizontal: 16,
  },
  error: { color: colors.danger, textAlign: 'center', fontSize: 14, lineHeight: 20 },
  actions: { gap: 10, marginTop: 12 },
});
